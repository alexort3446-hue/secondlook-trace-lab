# SecondLook

[Run the demo](https://alexort3446-hue.github.io/secondlook-trace-lab/) · [Inspect the agent](agent.cjs) · [Inspect the tracing code](trace.cjs)

Eight links describe five fictional jobs. Can a small agent avoid doing the same work twice without changing which jobs reach human review?

Open `index.html` or download it to run locally. No account or external model needed. The public demo contains no telemetry SDK. Use **Run offline** to replay both passes and **Inspect the local event log** to follow each decision.

| Local fixture | Raw URLs | Canonical IDs |
| --- | ---: | ---: |
| Model calls | 22 | 13 |
| Tool calls | 14 | 8 |
| Input tokens | 133 | 76 |
| Output tokens | 22 | 13 |
| Offers sent to human review | 2 | 2 |

The same five decisions survive both passes. The 42.6% reduction is specific to this fixture. No jobs are actually submitted. Execution time varies with browser warm-up and trace collection. No metered inference service is used, so these counts do not represent dollar savings.

## What runs

The model is a small feed-forward neural policy. Each call consumes a set of structured input tokens. A learned embedding sum, 20 tanh units and a five-way action head produce one action token. This is a closed vocabulary, not an LLM. The agent can call two in-memory tools, inspect terms and check the payout rail, before reaching a decision. Examples and labels are synthetic. The validation split measures interpolation on the same generator, not accuracy on real listings.

The first cache uses the complete link as a key. The second removes fragments and two known attribution parameters from the fictional URLs. It keeps the project namespace, issue number and unknown query parameters. This is a per-run cache for immutable fixtures. A production system would also need to handle changing terms and expiry.

## Reproduce

Node.js 24 with npm is enough to use the saved weights. From a clean checkout run:

```sh
npm install --ignore-scripts --no-save --no-audit --no-fund @sentry/browser@11.29.0 esbuild@0.25.12
node check.cjs
node build.cjs
```

The tests use the real Sentry browser SDK with an in-memory transport and a synthetic project identifier. They assert distinct trace IDs, the relationship of child spans to the root, token totals, tool calls, input order independence and cache behavior. The optional training script uses Python 3 and NumPy (`python train.py`).

The build also creates a local-only `Enviar.html` for the project owner. It sends nothing on page load. If you supply your own project DSN and click the send button, the two experimental runs go to your Sentry project. Each run has a separate trace and emits model and tool spans under an agent span. The public page enforces a no-connect policy. Do not put your own project configuration into the repository.

Code and documentation created with OpenAI Codex. All job examples are fictional.
