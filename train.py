"""Train the small action-token model used by the offline demo. Requires numpy."""
import json
from pathlib import Path
import numpy as np

rng = np.random.default_rng(23)
actions = ['inspect', 'rail', 'skip', 'hold', 'review']
def example():
    step = rng.choice(['listing','terms','payment'])
    words = [step, rng.choice(['docs','code','art','data']), rng.choice(['eng','spa'])]
    words.extend(rng.choice(['remote','posted','hourly','task','entry','team','solo','new'],
                            size=rng.integers(1,6), replace=False))
    if step == 'listing':
        answer = 'inspect'
    elif step == 'terms':
        status = rng.choice(['funded','pending','fee','expired','unpaid'])
        words.append(status)
        answer = {'funded':'rail','pending':'hold'}.get(status,'skip')
    else:
        rail = rng.choice(['paypal','eth','base','unspecified','wire'])
        words.append(rail)
        answer = 'review' if rail in ('paypal','eth') else 'hold'
    return [str(s) for s in words], answer

records = [example() for _ in range(2600)]
vocab = sorted({word for words,_ in records for word in words})
x = np.zeros((len(records),len(vocab)))
y = np.zeros((len(records),len(actions)))
for i,(words,target) in enumerate(records):
    x[i,[vocab.index(word) for word in words]] = 1
    y[i,actions.index(target)] = 1
w = rng.normal(0,0.12,(len(vocab),20))
v = rng.normal(0,0.12,(20,len(actions)))
for i in range(800):
    k = rng.integers(0,2300,96)
    h = np.tanh(x[k] @ w)
    p = np.exp(h @ v)
    d = (p / p.sum(axis=1, keepdims=True) - y[k])/len(k)
    dw = x[k].T @ ((d @ v.T)*(1-h*h))
    v -= 0.25 * h.T @ d
    w -= 0.25 * dw
correct = ((np.tanh(x[2300:] @ w) @ v).argmax(1) == y[2300:].argmax(1)).sum()
print(f'{correct}/300 held-out synthetic examples (same generator)')
assert correct >= 298
model = dict(vocab=vocab,actions=actions,w=w.round(7).tolist(),v=v.round(7).tolist())
Path(__file__).with_name('weights.json').write_text(json.dumps(model,separators=(',',':')), encoding='utf8')
