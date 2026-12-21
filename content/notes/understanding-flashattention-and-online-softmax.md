---
title: "Understanding FlashAttention and Online Softmax"
description: "A three-score example shows how attention can process one tile at a time, even when the largest score arrives last."
date: "2026-12-21"
readTime: "3 min read"
category: "Model Engineering"
---

Suppose you’re computing attention for one query. You’ve processed half the keys and discarded their scores. Then you find a much larger score in the second half. Every weight you computed earlier needs to shrink.

How do you correct those weights when the scores are gone?

The useful observation is that **every earlier weight shrinks by the same factor**. You can apply that factor once to a running sum. That’s the trick behind online softmax, and it explains how FlashAttention can work with small blocks of scores.

## Why discard the scores?

For a sequence of 4,096 tokens, one attention head has 4,096 × 4,096 possible query-key pairs. Storing one full matrix of scores at two bytes per entry costs **32 MiB**. A separate matrix of probabilities would take another 32 MiB. Double the sequence length and each matrix grows to 128 MiB.

A straightforward implementation writes scores to GPU memory, reads them to compute softmax and then reads the probabilities to combine the values. [FlashAttention](https://arxiv.org/abs/2205.14135) splits the work into tiles that fit in fast on-chip memory. It uses each tile to update the output before discarding the tile’s scores.

## Three numbers to carry forward

For one query, let each score be the scaled dot product of the query with a key. The output is a weighted average of the corresponding values. For a single row, keep:

- **m**, the largest score seen so far.
- **z**, the sum of the weights, each computed as `exp(score − m)`.
- **u**, the sum of each weight times its value.

Subtracting the maximum keeps the exponentials at or below one. The final output is `u / z`. In a real attention head, **u** is a vector. I’ll use scalar values here so we can check the arithmetic by hand.

## A maximum that changes halfway through

Take scores **[0, 0, ln 2]** and values **[2, 6, 10]**. Process the first two entries together, then the last one.

| Step | Maximum m | Weight sum z | Weighted sum u |
| --- | ---: | ---: | ---: |
| First two entries | 0 | 2 | 8 |
| Rescale old contributions | ln 2 | 1 | 4 |
| Add the last entry | ln 2 | 2 | 14 |

The first two weights are both one. Their weighted average is 8 / 2 = 4. Then the final score moves the maximum from zero to ln 2. The correction factor is `exp(0 − ln 2) = 0.5`. Multiplying **both** running sums by 0.5 preserves the old average while reducing the old entries’ influence.

The new entry has weight one relative to the new maximum. It adds one to **z** and ten to **u**, giving **14 / 2 = 7**.

As a cross-check, ordinary softmax over all three scores gives unnormalized weights [1, 1, 2]. The output is (2 + 6 + 20) / 4 = 7. We got the same answer without revisiting the first two scores.

## A runnable version

This Python function handles one row of finite, unmasked scores. Each tile contains pairs of scores and scalar values. It assumes at least one pair overall.

```python
from math import exp, inf, log

def online_attention(tiles):
    m, z, u = -inf, 0.0, 0.0
    for tile in tiles:
        if not tile:
            continue
        new_m = max(m, max(s for s, _ in tile))
        scale = exp(m - new_m)
        z *= scale
        u *= scale
        for score, value in tile:
            weight = exp(score - new_m)
            z += weight
            u += weight * value
        m = new_m
    return u / z

tiles = [[(0, 2), (0, 6)], [(log(2), 10)]]
print(online_attention(tiles))  # 7.0
```

If the next tile’s maximum is smaller, the scale is one. If it’s larger, the [online normalizer](https://arxiv.org/abs/1805.02867) lets us rescale all prior contributions in one operation.

## From one row to a GPU kernel

A kernel handles a block of queries together. It multiplies that block by a tile of keys, applies any causal mask, updates each row’s maximum and sum, and multiplies the resulting weights by the corresponding value tile. Each row gets its own correction factor. A fully masked tile needs special handling so the kernel never subtracts negative infinity from itself.

Dense attention still evaluates a quadratic number of query-key pairs. The saving comes from avoiding repeated trips to GPU memory for the full score and probability matrices. Different accumulation orders can also produce small floating-point differences.

This helps distinguish FlashAttention from [KV caching](/notes/understanding-kv-caching). A KV cache keeps earlier keys and values for the **next token**. FlashAttention changes how the **current attention operation** reads and combines them. A serving engine can use both.
