---
title: "NanoInfer"
slug: "nanoinfer"
---

## What changes under load?

I built NanoInfer to answer a scheduling question. If a second prompt arrives while the first response is streaming, how soon can the server start working on it?

My baseline holds a lock until Hugging Face `generate()` finishes. NanoInfer revisits the queue after each generation step. It can admit a new prompt while earlier requests are still generating, then decode their next tokens together.

## Benchmark results

I compared both implementations with **SmolLM2-135M-Instruct**. At eight concurrent requests, P99 time to first token fell from **1,716.8 ms to 342.3 ms**. P99 measures the slow end of the recorded requests.

| Concurrent requests | Engine | Tokens/s | P99 first token | P99 total |
| --- | --- | ---: | ---: | ---: |
| 1 | Baseline | 85.8 | 76.0 ms | 328.2 ms |
| 1 | NanoInfer | 81.4 | 59.3 ms | 319.8 ms |
| 4 | Baseline | 84.0 | 600.3 ms | 853.1 ms |
| 4 | NanoInfer | 90.3 | 251.4 ms | 1,203.8 ms |
| 8 | Baseline | 85.2 | 1,716.8 ms | 1,968.1 ms |
| 8 | NanoInfer | **117.6** | **342.3 ms** | **1,422.5 ms** |

The crossover matters. One request ran slightly faster on the baseline by throughput. At four, NanoInfer started replies sooner but took longer to finish at P99. At eight, it improved both first-token and completion latency.

[Full benchmark table](https://github.com/themdanas/mini-llm-inference-server/blob/main/benchmark/comparison_results.md) · [Comparison script](https://github.com/themdanas/mini-llm-inference-server/blob/main/benchmark/compare_hf_vs_nanoinfer.py)

## Architecture

FastAPI handles connections while an asynchronous engine loop schedules model work. Each request has its own output stream, so the server can change the batch between tokens without changing the client connection.

```mermaid
flowchart TD
  A["FastAPI · /generate"] --> B["Inference engine"]
  B --> C["Scheduler"]
  C --> D["Prompt prefill"]
  C --> E["Batched decode"]
  D --> F["PyTorch transformer"]
  E --> F
  F <--> G["Paged KV cache"]
  F --> H["Sample per request"]
  H --> I["SSE token streams"]
  H -->|Unfinished| C
```

### Scheduling one step

Suppose A and B are generating when C arrives. The scheduler checks the token budget and available cache blocks. If C fits, the engine processes its prompt separately, then advances A and B in one decode pass. On the next step, C can join the decode batch. When A finishes, its blocks become available to another request.

This distinction between prompt processing and decoding shapes the implementation. A prompt can contain hundreds of tokens. Each active decoder needs just one new input token per step.

[Scheduler](https://github.com/themdanas/mini-llm-inference-server/blob/main/scheduler/scheduler.py) · [Engine loop](https://github.com/themdanas/mini-llm-inference-server/blob/main/serving/engine.py) · [Continuous batching explained](/notes/what-continuous-batching-solves)

### Allocating memory in pages

I preallocate separate key and value tensors. A page table maps each sequence's logical positions to physical blocks in those tensors. With 16 tokens per block, a 33-token sequence occupies three blocks and leaves 15 slots for growth. The next token can use one of those slots without moving the first 33.

The pool still reserves memory up front. Paging changes how requests share that pool. It also adds work at decode time because the model needs to gather blocks in sequence order.

[KV cache implementation](https://github.com/themdanas/mini-llm-inference-server/blob/main/memory/kv_cache.py) · [How KV caching works](/notes/understanding-kv-caching)

### Decoding unequal histories

For a batch of B requests, I pass the latest token from each request as a tensor of shape `(B, 1)`. The cache constructs a batched view of prior keys and values. An attention mask hides padding, and each sequence gets its own rotary position offset. A short reply can share a forward pass with a long one while attending only to its own history.

The transformer uses grouped-query attention and loads LLaMA-style checkpoints from Hugging Face. After the forward pass, the engine samples each row independently, checks stopping conditions and sends text deltas to the corresponding stream.

## Running the server

From the [repository setup instructions](https://github.com/themdanas/mini-llm-inference-server#quick-start), install the dependencies and start the server with the benchmark checkpoint.

```sh
python -m serving.server \
  --hf-model HuggingFaceTB/SmolLM2-135M-Instruct \
  --num-kv-blocks 512 --port 8000
```

Open the dashboard at `http://localhost:8000/` to watch the active batch and physical cache blocks. Start two streams, cancel one, and watch its blocks return to the pool.

```sh
curl -N http://localhost:8000/generate \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"Explain KV caching.","max_new_tokens":32,"stream":true}'
```

## Reading the measurements

The harness times NanoInfer through its first streamed data event. For the serialized baseline it times queueing, tokenization and a separate prompt forward pass before calling `generate()`. That extra pass contributes to the baseline's total runtime. The comparison measures these two serving paths, so it cannot isolate the speedup from batching alone.

The harness also estimates unused KV slots from sequence lengths and allocation rules. Those estimates describe reservation efficiency, not measured GPU memory consumption.
