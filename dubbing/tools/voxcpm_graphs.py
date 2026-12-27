"""Makes dub/voxcpm.zip: the graphs of VoxCPM2 for ONNX Runtime, without their numbers, and the list of which tensor of
the GGUF file goes where. Only for whoever changes the graphs:

    uv run --with onnx tools/voxcpm_graphs.py ~/.dub/models/voxcpm2-q8_0.gguf

The model is openbmb/VoxCPM2 (Apache 2.0); the graphs do what its own code does in `voxcpm/model/voxcpm2.py`."""

import json
import sys
import zipfile
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

from dub.voxcpm_files import BLOCK, GRAPHS, PLACES, WIDE, Source

WIDTH, SMALL = 2048, 1024
HEADS, KEYS, HEAD = 16, 2, 128
PATCH, FEATURES = 4, 64
FLOAT, INT = TensorProto.FLOAT, TensorProto.INT32
MICROSOFT = "com.microsoft"
PAGE = 4096
"""Tensors begin at a page of the file, so that the system can map them."""


class Graph:
    def __init__(self, name: str, source: Source):
        self.name = name
        self.source = source
        self.tensors: list[tuple[int, str]] = []
        self._nodes: list[onnx.NodeProto] = []
        self._kept: dict[object, onnx.TensorProto] = {}
        self._end = 0

    def op(self, kind: str, *given: str, out: str | list[str] = "", domain: str = "", **how: object) -> str:
        made = [out] if isinstance(out, str) else out
        made = [name or f"{kind}_{len(self._nodes)}" for name in made]
        self._nodes.append(helper.make_node(kind, given, made, domain=domain, **how))
        return made[0]

    def number(self, value: object, kind: type = np.int64) -> str:
        """A number the graph itself needs."""
        array = np.array(value, kind)
        key = (array.tobytes(), array.shape, kind)
        if key not in self._kept:
            self._kept[key] = numpy_helper.from_array(array, f"number_{len(self._kept)}")
        return self._kept[key].name

    def tensor(self, asked: str, shape: tuple[int, ...], kind: int = FLOAT) -> str:
        """Numbers of the model, that come from the file."""
        if asked not in self._kept:
            size = int(np.prod(shape)) * (1 if kind == TensorProto.UINT8 else 4)
            tensor = TensorProto(name=asked, data_type=kind, dims=shape, data_location=TensorProto.EXTERNAL)
            for key, value in {"location": f"{self.name}.bin", "offset": self._end, "length": size}.items():
                tensor.external_data.add(key=key, value=str(value))
            self.tensors.append((self._end, asked))
            self._end = -(-(self._end + size) // PAGE) * PAGE
            self._kept[asked] = tensor
        return self._kept[asked].name

    def plain(self, name: str, shape: tuple[int, ...] | None = None) -> str:
        return self.tensor(f"plain {name}", shape or self.source.shape(name))

    def linear(self, x: str, name: str, bits: int = 32) -> str:
        weight = f"{name}.weight"
        out, into = self.source.shape(weight)
        if bits == 32:
            x = self.op("MatMul", x, self.tensor(f"turned {weight}", (into, out)))
        else:
            word, block = {4: ("four", BLOCK), 8: ("eight", WIDE)}[bits]
            codes = self.tensor(f"{word}_codes {weight}", (out, into // block, block * bits // 8), TensorProto.UINT8)
            scales = self.tensor(f"{word}_scales {weight}", (out, into // block))
            size = {"K": into, "N": out, "bits": bits, "block_size": block, "accuracy_level": 4}
            x = self.op("MatMulNBits", x, codes, scales, domain=MICROSOFT, **size)
        return self.op("Add", x, self.plain(f"{name}.bias")) if f"{name}.bias" in self.source.tensors else x

    def norm(self, x: str, name: str) -> str:
        scale = self.plain(f"{name}.weight")
        return self.op("SimplifiedLayerNormalization", x, scale, axis=-1, epsilon=1e-5, stash_type=1)

    def silu(self, x: str) -> str:
        return self.op("QuickGelu", x, domain=MICROSOFT, alpha=1.0)

    def forward(self, x: str, name: str, bits: int) -> str:
        """The second half of a layer."""
        y = self.norm(x, f"{name}.ffn_norm")
        gate = self.silu(self.linear(y, f"{name}.ffn_gate", bits))
        y = self.op("Mul", gate, self.linear(y, f"{name}.ffn_up", bits))
        return self.op("Add", x, self.linear(y, f"{name}.ffn_down", bits))

    def cut(self, x: str, start: int, end: int, axis: int) -> str:
        return self.op("Slice", x, self.number([start]), self.number([end]), self.number([axis]))

    def last(self, x: str) -> str:
        return self.op("Gather", x, self.number(-1), axis=1)

    def convolve(self, x: str, name: str, stride: int = 1, reach: int = 1, groups: int = 1) -> str:
        """Nothing here hears what comes later: all of the padding is in front."""
        out, into, size = ((1,) + self.source.shape(f"{name}.weight_v"))[-3:]
        weight = self.tensor(f"convolved {name}", (out, into, size))
        before = (size - 1) * reach if stride == 1 else stride
        how = {"kernel_shape": [size], "strides": [stride], "dilations": [reach], "pads": [before, 0], "group": groups}
        return self.op("Conv", x, weight, self.plain(f"{name}.bias"), **how)

    def snake(self, x: str, name: str) -> str:
        size = self.source.shape(f"{name}.alpha")
        wave = self.op("Sin", self.op("Mul", x, self.plain(f"{name}.alpha", (1, *size))))
        wave = self.op("Mul", self.op("Mul", wave, wave), self.tensor(f"slope {name}.alpha", (1, *size)))
        return self.op("Add", x, wave)

    def unit(self, x: str, name: str, reach: int) -> str:
        channels = self.source.shape(f"{name}.0.alpha")[0]
        y = self.convolve(self.snake(x, f"{name}.0"), f"{name}.1", reach=reach, groups=channels)
        return self.op("Add", x, self.convolve(self.snake(y, f"{name}.2"), f"{name}.3"))

    def finished(self, given: dict[str, list], made: dict[str, list]) -> bytes:
        def named(values: dict[str, list]) -> list[onnx.ValueInfoProto]:
            whole = ("seen", "all")
            return [
                helper.make_tensor_value_info(name, INT if name in whole else FLOAT, shape)
                for name, shape in values.items()
            ]

        graph = helper.make_graph(self._nodes, self.name, named(given), named(made), list(self._kept.values()))
        versions = [helper.make_opsetid("", 21), helper.make_opsetid(MICROSOFT, 1)]
        return helper.make_model(graph, opset_imports=versions, ir_version=10).SerializeToString()


def in_turn(graph: Graph, x: str, name: str, layers: int, bits: int, places: bool) -> tuple[str, dict, dict]:
    """Layers that see only what came before, and remember it."""
    given: dict[str, list] = {"seen": [1], "all": [1]}
    made: dict[str, list] = {}
    where = [graph.tensor(f"{wave} {PLACES}", (PLACES, HEAD // 2)) for wave in ("cos", "sin")] if places else []
    for i in range(layers):
        layer = f"{name}.blk.{i}"
        y = graph.norm(x, f"{layer}.attn_norm")
        asks = [graph.linear(y, f"{layer}.attn_{part}", bits) for part in "qkv"]
        keeps = [f"key_{i}", f"value_{i}"]
        y = graph.op(
            "GroupQueryAttention",
            *asks,
            *[f"old_{keep}" for keep in keeps],
            "seen",
            "all",
            *where,
            out=["", *keeps],
            domain=MICROSOFT,
            num_heads=HEADS,
            kv_num_heads=KEYS,
            do_rotary=int(places),
        )
        for keep in keeps:
            given[f"old_{keep}"] = [1, KEYS, "before", HEAD]
            made[keep] = [1, KEYS, "after", HEAD]
        x = graph.op("Add", x, graph.linear(y, f"{layer}.attn_output", bits))
        x = graph.forward(x, layer, bits)
    return graph.norm(x, f"{name}.output_norm"), given, made


def at_once(graph: Graph, x: str, name: str, layers: int, bits: int, size: int) -> str:
    """Layers for sequences of a fixed small size, in which everything sees everything."""
    cos, sin = (graph.tensor(f"{wave} {size}", (size, HEAD // 2)) for wave in ("cos", "sin"))

    def heads(y: str, count: int) -> str:
        y = graph.op("Reshape", y, graph.number([-1, size, count, HEAD]))
        return graph.op("Transpose", y, perm=[0, 2, 1, 3])

    def placed(y: str) -> str:
        a, b = graph.cut(y, 0, HEAD // 2, -1), graph.cut(y, HEAD // 2, HEAD, -1)
        first = graph.op("Sub", graph.op("Mul", a, cos), graph.op("Mul", b, sin))
        second = graph.op("Add", graph.op("Mul", b, cos), graph.op("Mul", a, sin))
        return graph.op("Concat", first, second, axis=-1)

    # All sequences go through the big multiplications as one, which takes less time.
    x = graph.op("Reshape", x, graph.number([1, -1, SMALL]))
    for i in range(layers):
        layer = f"{name}.blk.{i}"
        y = graph.norm(x, f"{layer}.attn_norm")
        ask = placed(heads(graph.linear(y, f"{layer}.attn_q", bits), HEADS))
        key = placed(heads(graph.linear(y, f"{layer}.attn_k", bits), KEYS))
        value = heads(graph.linear(y, f"{layer}.attn_v", bits), KEYS)
        # Eight heads share one key: they stand below each other in one matrix.
        ask = graph.op("Reshape", ask, graph.number([-1, KEYS, HEADS // KEYS * size, HEAD]))
        ask = graph.op("Mul", ask, graph.number(HEAD**-0.5, np.float32))
        share = graph.op("Softmax", graph.op("MatMul", ask, graph.op("Transpose", key, perm=[0, 1, 3, 2])), axis=-1)
        y = graph.op("Reshape", graph.op("MatMul", share, value), graph.number([-1, HEADS, size, HEAD]))
        y = graph.op("Reshape", graph.op("Transpose", y, perm=[0, 2, 1, 3]), graph.number([1, -1, HEADS * HEAD]))
        x = graph.op("Add", x, graph.linear(y, f"{layer}.attn_output", bits))
        x = graph.forward(x, layer, bits)
    return graph.op("Reshape", graph.norm(x, f"{name}.output_norm"), graph.number([-1, size, SMALL]))


def hear(graph: Graph) -> bytes:
    """Four frames of sound as one word for the language model."""
    count = graph.op("Shape", "patches", start=0, end=1)
    first = graph.op("Concat", count, graph.number([1, SMALL]), axis=0)
    first = graph.op("Expand", graph.plain("locenc.cls_token", (1, 1, SMALL)), first)
    x = graph.op("Concat", first, graph.linear("patches", "locenc.in_proj"), axis=1)
    x = at_once(graph, x, "locenc", graph.source.facts["voxcpm2.locenc.n_layers"], 8, PATCH + 1)
    x = graph.linear(graph.op("Gather", x, graph.number(0), axis=1), "proj.enc_to_lm")
    graph.op("Identity", x, out="heard")
    return graph.finished({"patches": ["patches", PATCH, FEATURES]}, {"heard": ["patches", WIDTH]})


def think(graph: Graph) -> bytes:
    """The big language model: what is to be said next. Of a place that holds sound only the rounded thought is used."""
    x, given, made = in_turn(graph, "words", "tslm", graph.source.facts["voxcpm2.tslm.n_layers"], 4, True)
    steps = graph.number(graph.source.facts["voxcpm2.fsq.scale"], np.float32)
    rounded = graph.op("Round", graph.op("Mul", graph.op("Tanh", graph.linear(x, "fsq.in_proj")), steps))
    graph.op("Identity", x, out="thought")
    graph.op("Identity", graph.linear(graph.op("Div", rounded, steps), "fsq.out_proj"), out="rounded")
    size = [1, "words", WIDTH]
    return graph.finished({"words": size} | given, {"thought": size, "rounded": size} | made)


def shape(graph: Graph) -> bytes:
    """The small language model: how it is said. It gives what the next frames are drawn from, and whether they are the
    last."""
    x = graph.linear(graph.op("Concat", "thought", "heard", axis=-1), "proj.fusion")
    x, given, made = in_turn(graph, x, "ralm", graph.source.facts["voxcpm2.ralm.n_layers"], 4, False)
    thought = graph.last("thought")
    plan = [graph.linear(thought, "proj.lm_to_dit"), graph.linear(graph.last(x), "proj.res_to_dit")]
    plan = [graph.op("Unsqueeze", part, graph.number([1])) for part in plan]
    graph.op("Concat", *plan, axis=1, out="plan")
    ends = graph.linear(graph.silu(graph.linear(thought, "stop.proj")), "stop.head")
    graph.op("Identity", ends, out="ends")
    size = [1, "words", WIDTH]
    return graph.finished({"thought": size, "heard": size} | given, {"plan": [1, 2, SMALL], "ends": [1, 2]} | made)


def draw(graph: Graph) -> bytes:
    """One step from noise towards four frames of sound."""
    half = SMALL // 2
    speeds = 1000 * np.exp(np.arange(half) * -np.log(10_000) / (half - 1))

    def time(value: str, name: str) -> str:
        angle = graph.op("Mul", value, graph.number(speeds[None], np.float32))
        waves = graph.op("Concat", graph.op("Sin", angle), graph.op("Cos", angle), axis=-1)
        return graph.linear(graph.silu(graph.linear(waves, f"{name}.0")), f"{name}.1")

    # The second time is for a kind of training this model did not get; it is always nought.
    now = graph.op("Add", time("time", "locdit.time_mlp"), time(graph.number([[0]], np.float32), "locdit.dt_mlp"))
    count = graph.op("Concat", graph.op("Shape", "frames", start=0, end=1), graph.number([1, SMALL]), axis=0)
    now = graph.op("Expand", graph.op("Unsqueeze", now, graph.number([0])), count)
    before, frames = graph.linear("before", "locdit.cond_proj"), graph.linear("frames", "locdit.in_proj")
    x = graph.op("Concat", "plan", now, before, frames, axis=1)
    size = 2 + 1 + PATCH + PATCH
    x = at_once(graph, x, "locdit", graph.source.facts["voxcpm2.locdit.n_layers"], 8, size)
    graph.op("Identity", graph.linear(graph.cut(x, size - PATCH, size, 1), "locdit.out_proj"), out="way")
    sound = ["several", PATCH, FEATURES]
    given = {"plan": ["several", 2, SMALL], "frames": sound, "before": sound, "time": [1, 1]}
    return graph.finished(given, {"way": sound})


def listen(graph: Graph) -> bytes:
    """Sound at 16 kHz to 25 frames a second."""
    x = graph.convolve("sound", "vae.enc.conv0")
    for i, stride in enumerate((2, 5, 8, 8)):
        part = f"vae.enc.blk.{i}"
        for j, reach in enumerate((1, 3, 9)):
            x = graph.unit(x, f"{part}.res.{j}", reach)
        x = graph.convolve(graph.snake(x, f"{part}.sub.3"), f"{part}.sub.4", stride)
    graph.op("Identity", graph.convolve(x, "vae.enc.fc_mu"), out="frames")
    return graph.finished({"sound": [1, 1, "samples"]}, {"frames": [1, FEATURES, "frames"]})


def speak(graph: Graph) -> bytes:
    """25 frames a second to sound at 48 kHz."""
    x = graph.convolve(graph.convolve("frames", "vae.dec.layer.0", groups=FEATURES), "vae.dec.layer.1")
    for i, stride in enumerate((8, 6, 5, 2, 2, 2), 2):
        part = f"vae.dec.layer.{i}.block"
        channels, out, size = graph.source.shape(f"{part}.1.weight_v")
        rate = [f"best_rate vae.dec.sr_cond.{i}.{name}_embed" for name in ("scale", "bias")]
        scale, bias = (graph.tensor(name, (1, channels, 1)) for name in rate)
        x = graph.snake(graph.op("Add", graph.op("Mul", x, scale), bias), f"{part}.0")
        weight = graph.tensor(f"convolved {part}.1", (channels, out, size))
        how = {"kernel_shape": [size], "strides": [stride], "pads": [0, stride]}
        x = graph.op("ConvTranspose", x, weight, graph.plain(f"{part}.1.bias"), **how)
        for j, reach in enumerate((1, 3, 9), 2):
            x = graph.unit(x, f"{part}.{j}", reach)
    graph.op("Tanh", graph.convolve(graph.snake(x, "vae.dec.layer.8"), "vae.dec.layer.9"), out="sound")
    return graph.finished({"frames": [1, FEATURES, "frames"]}, {"sound": [1, 1, "samples"]})


def main() -> None:
    lists: dict[str, list] = {}
    with Path(sys.argv[1]).expanduser().open("rb") as file, zipfile.ZipFile(GRAPHS, "w") as out:
        source = Source(file)

        def put(name: str, content: bytes | str) -> None:
            # Always the same date, so that the same graphs make the same file.
            out.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), content, zipfile.ZIP_DEFLATED, 9)

        for make in (hear, think, shape, draw, listen, speak):
            graph = Graph(make.__name__, source)
            put(f"{graph.name}.onnx", make(graph))
            lists[graph.name] = graph.tensors
        put("tensors.json", json.dumps(lists, separators=(",", ":")))
    print(f"{GRAPHS}: {GRAPHS.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
