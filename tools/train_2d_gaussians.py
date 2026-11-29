"""Fit 2D gaussians to one official character image (transparent PNG).

Each gaussian has a position, two axis lengths, a rotation, a colour and an opacity.
Image model: the gaussians are stacked in a fixed order (index 0 on top) and blended like 3DGS:
colour = sum(c_i a_i T_i), T_i = prod_{j<i}(1 - a_j), a_i = o_i G_i; compared with the premultiplied target.
The browser draws them from the last to the first with normal "over" blending, which gives the same picture.

usage: python3 tools/train_2d_gaussians.py in.png out.json [N] [iters] [height]
"""
import sys, json, math, time
import numpy as np, torch
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 2000
ITERS = int(sys.argv[4]) if len(sys.argv) > 4 else 900
TH = int(sys.argv[5]) if len(sys.argv) > 5 else 170
torch.manual_seed(0); np.random.seed(0)

im = Image.open(src).convert("RGBA")
TW = round(im.width * TH / im.height)
a = np.asarray(im.resize((TW, TH), Image.LANCZOS), dtype=np.float32) / 255.0
tgt_a = torch.tensor(a[..., 3])
tgt_c = torch.tensor(a[..., :3] * a[..., 3:4])
ar = TW / TH
# pixel centres in image-height units: x in [0, ar], y in [0, 1] (y down)
ys, xs = torch.meshgrid((torch.arange(TH) + .5) / TH, (torch.arange(TW) + .5) / TH, indexing="ij")
P = torch.stack([xs.reshape(-1), ys.reshape(-1)], 1)

# start on opaque pixels, more of them near edges/details (where colour changes)
g = np.abs(np.diff(a[..., :3].sum(-1), axis=0, prepend=0)) + np.abs(np.diff(a[..., :3].sum(-1), axis=1, prepend=0)) + np.abs(np.diff(a[..., 3], axis=1, prepend=0))
w = (a[..., 3] > 0.3) * (0.4 + g.clip(0, 1) * 3)
w = w.reshape(-1) / w.sum()
idx = np.random.choice(len(w), N, p=w)
pos = P[idx].clone() + (torch.rand(N, 2) - .5) / TH
col0 = torch.tensor(a[..., :3].reshape(-1, 3)[idx]).clamp(.02, .98)
pos = torch.nn.Parameter(pos)
lsc = torch.nn.Parameter(torch.full((N, 2), math.log(1.6 / TH)))
rot = torch.nn.Parameter(torch.rand(N) * math.pi)
colr = torch.nn.Parameter(torch.logit(col0))
opr = torch.nn.Parameter(torch.full((N,), -0.5))
opt = torch.optim.Adam([{"params": [pos], "lr": 6e-4}, {"params": [lsc], "lr": 1.5e-2}, {"params": [rot], "lr": 2e-2},
                        {"params": [colr], "lr": 2e-2}, {"params": [opr], "lr": 2e-2}])

def render(chunk=6000):
    sx, sy = torch.exp(lsc[:, 0]), torch.exp(lsc[:, 1])
    c, s = torch.cos(rot), torch.sin(rot)
    # inverse covariance of R diag(s^2) R^T
    ia, ib = 1 / (sx * sx), 1 / (sy * sy)
    A = c * c * ia + s * s * ib; B = c * s * (ia - ib); C = s * s * ia + c * c * ib
    o = torch.sigmoid(opr); rgb = torch.sigmoid(colr)
    cs, al = [], []
    for k in range(0, P.shape[0], chunk):
        d = P[k:k + chunk, None, :] - pos[None]
        q = A * d[..., 0] ** 2 + 2 * B * d[..., 0] * d[..., 1] + C * d[..., 1] ** 2
        al_i = (o * torch.exp(-0.5 * q) * (q < 25)).clamp(max=0.99)
        T = torch.cumprod(torch.cat([torch.ones_like(al_i[:, :1]), 1 - al_i[:, :-1]], 1), 1)
        wgt = al_i * T
        al.append(wgt.sum(1)); cs.append(wgt @ rgb)
    return torch.cat(cs).reshape(TH, TW, 3), torch.cat(al).reshape(TH, TW)

t0 = time.time()
for it in range(ITERS):
    opt.zero_grad()
    rc, ra = render()
    loss = (rc - tgt_c).abs().mean() + (ra - tgt_a).abs().mean()
    loss.backward(); opt.step()
    with torch.no_grad():
        lsc.clamp_(math.log(0.35 / TH), math.log(12 / TH))
    if it % 100 == 0 or it == ITERS - 1:
        print(it, round(loss.item(), 4), round(time.time() - t0), "s", flush=True)

with torch.no_grad():
    rc, ra = render()
    o = torch.sigmoid(opr); keep = o > 0.02
    Image.fromarray((np.dstack([(rc.clamp(0, 1) / ra.clamp(min=1e-3).unsqueeze(-1)).clamp(0, 1).numpy(), ra.clamp(0, 1).numpy()[..., None]]) * 255).astype(np.uint8), "RGBA").save(out + ".png")
    rgb = (torch.sigmoid(colr) * 255).round().int()
    g = []
    for i in torch.nonzero(keep).flatten().tolist():
        g += [round(pos[i, 0].item() / ar, 4), round(pos[i, 1].item(), 4), round(math.exp(lsc[i, 0].item()), 5), round(math.exp(lsc[i, 1].item()), 5),
              round(rot[i].item() % math.pi, 3), *rgb[i].tolist(), round(o[i].item(), 3)]
    # x is stored as a fraction of the width, y and the sizes as fractions of the height
    json.dump({"ar": round(ar, 4), "n": int(keep.sum()), "g": g}, open(out, "w"), separators=(",", ":"))
    print("kept", int(keep.sum()), "of", N)
