"""The coarse search of one template shape as an ONNX graph, so one call scores every second window of a picture.

For each window the graph computes the same three numbers the fine comparison uses (the drawing as a unit vector, the
mean colour, the contrast), but the drawing only along the first principal axes of the templates, by convolutions of
stride two. A 1x1 convolution then scores every template at every window:

    score = drawing . drawing_t - COLOUR_WEIGHT * |mean - mean_t|^2 - CONTRAST_WEIGHT * (ln rms - ln rms_t)^2

The window means drop out of the projection because every template's drawing is centred per channel, so the axes are.
"""

from __future__ import annotations

import math

import numpy as np
import onnx
import onnxruntime as ort
from onnx import TensorProto, helper, numpy_helper

from .icons import CHANNEL_WEIGHTS, describe

COLOUR_WEIGHT = 0.0003
CONTRAST_WEIGHT = 0.2


def scores(unit, mean, rms, t_unit, t_mean, t_rms, colour_weight: float = COLOUR_WEIGHT,
           contrast_weight: float = CONTRAST_WEIGHT) -> np.ndarray:
    """Full scores of described windows (rows) against described templates (columns)."""
    drawing = unit @ t_unit.T
    colour = np.maximum(0, (mean ** 2).sum(1)[:, None] + (t_mean ** 2).sum(1)[None, :] - 2 * mean @ t_mean.T)
    contrast = np.log(np.maximum(rms, 1e-3))[:, None] - np.log(np.maximum(t_rms, 1e-3))[None, :]
    return drawing - colour_weight * colour - contrast_weight * contrast ** 2


class CoarseNet:
    """Scores every second window of one side against the templates of one shape."""

    def __init__(self, mask: np.ndarray, unit: np.ndarray, mean: np.ndarray, rms: np.ndarray, dims: int, threads: int,
                 stride: int = 2, colour_weight: float = COLOUR_WEIGHT, contrast_weight: float = CONTRAST_WEIGHT):
        side = mask.shape[0]
        count = int(mask.sum())
        dims = min(dims, len(unit))
        _, _, vt = np.linalg.svd(unit, full_matrices=False)
        self.basis = vt[:dims].astype(np.float32)
        self.side = side
        self.mask_yx = np.nonzero(mask)

        drawing = np.zeros((dims, 3, side, side), np.float32)
        for k, axis in enumerate(self.basis):
            axis = axis.reshape(count, 3)
            for c in range(3):
                drawing[k, c][mask] = axis[:, c] * CHANNEL_WEIGHTS[c]
        # One mask per input channel: sums of x (channels 0-2) and of x squared (channels 3-5).
        masked = np.repeat(mask[None, None].astype(np.float32), 6, axis=0)

        log_rms = np.log(np.maximum(rms, 1e-3))
        n = len(unit)
        # Feature order: drawing (dims), mean (3), |mean|^2, ln rms, (ln rms)^2.
        self.weights = np.hstack([unit @ self.basis.T, 2 * colour_weight * mean, np.full((n, 1), -colour_weight),
                                  2 * contrast_weight * log_rms[:, None],
                                  np.full((n, 1), -contrast_weight)]).astype(np.float32)
        self.bias = (-colour_weight * (mean ** 2).sum(1) - contrast_weight * log_rms ** 2).astype(np.float32)

        inits = [
            numpy_helper.from_array(drawing, "drawing"),
            numpy_helper.from_array(masked, "masked"),
            numpy_helper.from_array(np.array([1.0 / count], np.float32), "inv_count"),
            numpy_helper.from_array((CHANNEL_WEIGHTS ** 2).reshape(1, 3, 1, 1).astype(np.float32), "channel_w2"),
            numpy_helper.from_array(np.array([1e-6], np.float32), "eps"),
            numpy_helper.from_array(np.array([math.sqrt(count)], np.float32), "sqrt_count"),
            numpy_helper.from_array(np.array([1e-3], np.float32), "rms_floor"),
            numpy_helper.from_array(np.array([1], np.int64), "channel_axis"),
            numpy_helper.from_array(np.array([3, 3], np.int64), "split"),
            numpy_helper.from_array(self.weights.reshape(n, -1, 1, 1), "template_w"),
            numpy_helper.from_array(self.bias, "template_b"),
        ]
        self.stride = stride
        stride = {"strides": [stride, stride]}
        nodes = [
            helper.make_node("Conv", ["x", "drawing"], ["raw_drawing"], **stride),
            helper.make_node("Mul", ["x", "x"], ["x2"]),
            helper.make_node("Concat", ["x", "x2"], ["x_x2"], axis=1),
            helper.make_node("Conv", ["x_x2", "masked"], ["sums"], group=6, **stride),
            helper.make_node("Split", ["sums", "split"], ["sum1", "sum2"], axis=1),
            helper.make_node("Mul", ["sum1", "inv_count"], ["mean"]),
            helper.make_node("Mul", ["sum1", "mean"], ["sum1_mean"]),
            helper.make_node("Sub", ["sum2", "sum1_mean"], ["spread"]),
            helper.make_node("Mul", ["spread", "channel_w2"], ["spread_w"]),
            helper.make_node("ReduceSum", ["spread_w", "channel_axis"], ["norm2"], keepdims=1),
            helper.make_node("Max", ["norm2", "eps"], ["norm2_safe"]),
            helper.make_node("Sqrt", ["norm2_safe"], ["norm"]),
            helper.make_node("Div", ["raw_drawing", "norm"], ["unit"]),
            helper.make_node("Mul", ["mean", "mean"], ["mean2"]),
            helper.make_node("ReduceSum", ["mean2", "channel_axis"], ["mean_sq"], keepdims=1),
            helper.make_node("Div", ["norm", "sqrt_count"], ["rms"]),
            helper.make_node("Max", ["rms", "rms_floor"], ["rms_safe"]),
            helper.make_node("Log", ["rms_safe"], ["log_rms"]),
            helper.make_node("Mul", ["log_rms", "log_rms"], ["log_rms2"]),
            helper.make_node("Concat", ["unit", "mean", "mean_sq", "log_rms", "log_rms2"], ["features"], axis=1),
            helper.make_node("Conv", ["features", "template_w", "template_b"], ["score"]),
            helper.make_node("ReduceMax", ["score"], ["best"], axes=[1], keepdims=1),
        ]
        graph = helper.make_graph(
            nodes, "coarse", [helper.make_tensor_value_info("x", TensorProto.FLOAT, [1, 3, None, None])],
            [helper.make_tensor_value_info("best", TensorProto.FLOAT, [1, 1, None, None])], inits)
        model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 17)])
        model.ir_version = 8
        onnx.checker.check_model(model)
        options = ort.SessionOptions()
        options.intra_op_num_threads = threads
        options.inter_op_num_threads = 1
        options.log_severity_level = 3
        # Idle threads must not spin: the numpy work between two runs needs the cores.
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        # The scores of every template at every window of the smallest side take a hundred megabytes; an arena would
        # keep that much for each net after the first picture.
        options.enable_cpu_mem_arena = False
        self.session = ort.InferenceSession(model.SerializeToString(), options, providers=["CPUExecutionProvider"])

    def run(self, x: np.ndarray) -> np.ndarray:
        """Best score at every second window (top-left corners); x is the picture as (1, 3, height, width)."""
        return self.session.run(None, {"x": x})[0][0, 0]

    def score_windows(self, lab: np.ndarray, ys: np.ndarray, xs: np.ndarray) -> np.ndarray:
        """Scores of the windows with these top-left corners against every template, computed as the graph does."""
        pixels = lab[ys[:, None] + self.mask_yx[0][None, :], xs[:, None] + self.mask_yx[1][None, :]]
        unit, mean, rms = describe(pixels)
        log_rms = np.log(np.maximum(rms, 1e-3))[:, None]
        features = np.hstack([unit @ self.basis.T, mean, (mean ** 2).sum(1, keepdims=True), log_rms, log_rms ** 2])
        return features @ self.weights.T + self.bias
