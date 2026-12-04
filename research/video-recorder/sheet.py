"""A check sheet: every slot of a frame beside the catalogue icon it was read as, to look over by eye."""

import cv2
import numpy as np

from reader.icons import decode


def alt_sheet(frame, strip, read, pictures_by_id, names, size=96):
    """One strip: each slot crop, then its best item and the next two with scores and names."""
    font = cv2.FONT_HERSHEY_SIMPLEX
    cols = []
    for (x, y, side), (iid, score, margin, others) in zip(strip.boxes(), read):
        crop = cv2.resize(frame[int(y):int(y + side), int(x):int(x + side)], (size, size),
                          interpolation=cv2.INTER_CUBIC)
        parts = [crop]
        for cid, sc in [(iid, score)] + others[:2]:
            pic = pictures_by_id.get(cid)
            icon = np.zeros((size, size, 3), np.uint8)
            if pic is not None:
                icon = cv2.resize(pic[:, :, :3], (size, size), interpolation=cv2.INTER_AREA)
            label = np.zeros((14, size, 3), np.uint8)
            cv2.putText(label, f"{sc:.2f}", (2, 11), font, 0.38, (255, 255, 255), 1)
            parts += [icon, label]
        cols.append(np.vstack(parts))
        cols.append(np.zeros((cols[-1].shape[0], 4, 3), np.uint8))
    return np.hstack(cols)


def slot_sheet(frame, strips, readings, pictures_by_id, names, labels, size=64):
    rows = []
    font = cv2.FONT_HERSHEY_SIMPLEX
    for s, read, label in zip(strips, readings, labels):
        cells = []
        for (x, y, side), (iid, score, margin) in zip(s.boxes(), read):
            crop = frame[int(y):int(y + side), int(x):int(x + side)]
            crop = cv2.resize(crop, (size, size), interpolation=cv2.INTER_CUBIC)
            icon = np.zeros((size, size, 3), np.uint8)
            pic = pictures_by_id.get(iid)
            if pic is not None and score >= 0.6:
                bgr = pic[:, :, :3] if pic.shape[2] == 4 else pic
                icon = cv2.resize(bgr, (size, size), interpolation=cv2.INTER_AREA)
            cell = np.vstack([crop, icon, np.zeros((16, size, 3), np.uint8)])
            cv2.putText(cell, f"{score:.2f}", (2, 2 * size + 12), font, 0.4, (255, 255, 255), 1)
            cells.append(cell)
            cells.append(np.zeros((cell.shape[0], 4, 3), np.uint8))
        head = np.zeros((cells[0].shape[0], 110, 3), np.uint8)
        cv2.putText(head, label[:14], (2, 20), font, 0.45, (0, 255, 255), 1)
        rows.append(np.hstack([head, *cells]))
        rows.append(np.zeros((6, rows[-1].shape[1], 3), np.uint8))
    return np.vstack(rows)
