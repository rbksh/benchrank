# BenchRank

BenchRank measures matching engines, the programs at the heart of a stock exchange. It sends several engines the same stream of orders, times them, checks every answer, and turns the result into a score out of 1000.

I built it for the prelims of the IICPC Summer Trading Hackathon 2026.

**Live site:** [benchrank.vercel.app](https://benchrank.vercel.app). The front page is a live market running on the engine in this repo.

![Live market screen](docs/images/market.png)

This README assumes you know nothing about trading. Read it from the top and each section uses only what came before it. If you already know what an order book is, skip to [section 3](#3-how-the-matching-engine-works).

## Contents

1. [Trading from zero](#1-trading-from-zero)
2. [What problem BenchRank solves](#2-what-problem-benchrank-solves)
3. [How the matching engine works](#3-how-the-matching-engine-works)
4. [Generating a fake market](#4-generating-a-fake-market)
5. [Measuring latency honestly](#5-measuring-latency-honestly)
6. [Checking the answers](#6-checking-the-answers)
7. [The score](#7-the-score)
8. [Reading the screens](#8-reading-the-screens)
9. [What is real and what is sample data](#9-what-is-real-and-what-is-sample-data)
10. [Running it yourself](#10-running-it-yourself)
11. [Code map](#11-code-map)
12. [Limits and next steps](#12-limits-and-next-steps)
13. [Questions people ask](#13-questions-people-ask)
14. [Glossary](#14-glossary)

---

## 1. Trading from zero

### Buyers, sellers and the exchange

Say you own a share of a company and want to sell it. You need to find someone who wants to buy it at a price you both accept. An exchange (NSE, BSE, NASDAQ) does that search for you. Buyers and sellers send it messages called **orders**, and it pairs them up.

### Three messages

Almost everything on an exchange is built from three messages:

| Message | Meaning | Example |
|---|---|---|
| **Limit order** | Trade, but only at this price or better | "Buy 10 shares, pay at most 100.00" |
| **Market order** | Trade right now at whatever price is available | "Buy 10 shares immediately" |
| **Cancel** | Forget my earlier order | "Cancel order #42" |

A limit order may have to wait, because nobody might want your price yet. A market order doesn't wait, but you don't control the price.

### The order book

Limit orders that are still waiting sit in a list called the **order book**. It has two sides: buyers (**bids**) and sellers (**asks**).

```text
            price    quantity
  asks     100.03       40
           100.02       15
           100.01       25     <- best ask: the cheapest seller
  ------------------------
           100.00       30     <- best bid: the highest-paying buyer
  bids      99.99       10
            99.97       60
```

The gap between the best ask and the best bid is the **spread**, and the point halfway between them is the **mid price**:

```math
\text{spread} = P_{\text{ask}} - P_{\text{bid}} = 100.01 - 100.00 = 0.01
```

```math
\text{mid} = \frac{P_{\text{ask}} + P_{\text{bid}}}{2} = 100.005
```

### How a trade happens

A new buy order trades if its limit price is at least the best ask. A new sell order trades if its limit price is at most the best bid. This is called **crossing the spread**.

Suppose someone sends "buy 35 at 100.02" to the book above:

1. The cheapest seller has 25 shares at 100.01. Trade 25. The buyer still wants 10.
2. The next seller has 15 shares at 100.02. Trade 10. The buyer is done.
3. That second seller still has 5 shares waiting.

The order that was already waiting is the **maker**. The one that arrived and triggered the trade is the **taker**. The trade happens at the maker's price. That is why the first 25 shares cost 100.01, even though the buyer was willing to pay 100.02.

The average price the buyer paid is weighted by quantity:

```math
\bar{P} = \frac{\sum_i p_i \, q_i}{\sum_i q_i} = \frac{100.01 \times 25 + 100.02 \times 10}{35} \approx 100.0129
```

### Who goes first

If two sellers both ask 100.01, whose shares sell first? Most exchanges use **price-time priority**:

1. The better price goes first.
2. At the same price, whoever arrived earlier goes first.

It works like a shop queue where a better offer moves you to a shorter line, but nobody can push in within a line. This rule is the most important thing in the project. An engine that breaks it is taking money from the people who waited.

### The matching engine

The **matching engine** is the program that keeps the order book and applies these rules. It has to be:

- **Correct.** Every mistake is somebody's money.
- **Fast.** Prices go stale in microseconds.
- **Steady.** The busiest moments, such as a crash, are when people need it most.

BenchRank measures all three.

---

## 2. What problem BenchRank solves

You could time an engine with a normal load-testing tool. That goes wrong in two ways.

**It can't tell right from wrong.** A web load tester checks that a reply came back. It has no idea whether order #116 should have traded before order #121.

**It hides the worst delays.** Many tools send a request, wait for the reply, then send the next one. If the engine freezes, the tool politely stops sending and records one slow reply. Real traders don't stop. Their orders pile up behind the frozen one, and all of them are late. This measuring mistake is called **coordinated omission**, and [section 5](#5-measuring-latency-honestly) shows how large it gets.

BenchRank runs this pipeline instead:

```mermaid
flowchart LR
    A[Order flow generator] -->|same commands| B[Engine under test]
    B -->|time per order| C[Open-loop replay]
    B -->|answers| D[Verifier]
    E[Reference book] -->|right answers| D
    C -->|p50, p99, sustained rate| F[Score out of 1000]
    D -->|correctness| F
```

---

## 3. How the matching engine works

The reference engine is [`src/engine/orderBook.ts`](src/engine/orderBook.ts), about 160 lines.

### Prices are whole numbers

Computers can't store most decimals exactly (`0.1 + 0.2` gives `0.30000000000000004`). Two orders at "the same" price could end up looking different. So prices are stored as whole **ticks**, where one tick is 0.01. A price of 100.05 is stored as `10005`.

### Three data structures

The engine has to answer three questions quickly, and each one has its own structure:

| Question | Structure | Cost |
|---|---|---|
| What is the best price? | Sorted array of prices, best one last | $O(1)$ |
| Who is first in line at this price? | Linked list, oldest order at the head | $O(1)$ |
| Where is order #42, so I can cancel it? | Hash map from id to order | $O(1)$ on average |

$O(1)$ means the work doesn't grow with the size of the book.

```mermaid
flowchart LR
    P["prices: 10003, 10002, 10001 (best)"] --> L["level 10001"]
    L --> H["#7, qty 10 (oldest)"] --> M["#9, qty 5"] --> T["#12, qty 10 (newest)"]
    I["orders: id to order"] -.-> M
```

Opening a new price level takes a binary search, which needs about $\log_2 P$ steps for $P$ prices, and then an array insert that shifts the prices after it. In the worst case the shift costs $O(P)$. In practice $P$ is small: in the default run, neither side ever holds more than 163 prices. Keeping the best price at the *end* of the array helps too, because most activity happens near the best price, so little has to shift.

Why a linked list? Because cancels come from the middle of the queue. Removing an item from the middle of an array shifts everything after it. In a linked list you reconnect two neighbours:

```ts
if (order.prev) order.prev.next = order.next;
else level.head = order.next;
if (order.next) order.next.prev = order.prev;
else level.tail = order.prev;
```

### The matching loop

This is the heart of the engine:

```ts
while (qty > 0) {
  const level = opposite.best();
  if (!level) break;                       // nobody left on the other side
  const crosses = side === 'buy' ? level.price <= limit : level.price >= limit;
  if (!crosses) break;                     // the best price is not good enough

  const maker = this.nextMaker(level);     // the oldest order at that price
  const fill = Math.min(qty, maker.qty);
  trades.push({ makerId: maker.id, takerId, price: this.tradePrice(maker, limit), qty: fill });
  qty -= fill;
  maker.qty -= fill;
  level.qty -= fill;
  if (maker.qty === 0) this.unlink(opposite, level, maker);
}
```

In words: while I still want shares, look at the best price on the other side. If it's acceptable, trade with the oldest order there. Repeat.

Whatever is left over from a limit order joins the book. Whatever is left over from a market order is dropped. A market order needs no code of its own here, because it is a limit order with a limit nobody can fail to meet: infinity for a buy, zero for a sell.

### The five engines

[`src/engine/contestants.ts`](src/engine/contestants.ts) holds the engines that compete:

| Engine | Correct? | What is different |
|---|---|---|
| Indexed Book | Yes | The design above |
| Naive Book | Yes | One plain array per side, scanned from start to end every time |
| Queue Jumper | No | Fills the **newest** order first |
| Wrong Price | No | Trades at the taker's limit, not the maker's price |
| Ghost Cancel | No | Confirms every 50th cancel but leaves the order in the book |

The broken ones are there on purpose. A checker that has never caught a bug hasn't proved anything. Each bug is tiny. This is all of Queue Jumper:

```ts
export class QueueJumperBook extends OrderBook {
  protected override nextMaker(level: PriceLevel): RestingOrder {
    return level.tail!;   // should be level.head
  }
}
```

---

## 4. Generating a fake market

To test an engine you need orders. Purely random ones are too gentle, because real markets have moods. [`src/engine/orderFlow.ts`](src/engine/orderFlow.ts) builds the stream in four layers.

### Layer 1: the mood (a Markov chain)

The market is always in one of four **regimes**: calm, trend, volatile or crash. Before each order it rolls a weighted die to decide whether to switch. The weights depend only on the current regime, and that property is what makes it a **Markov chain**.

```math
T = \begin{pmatrix}
0.998 & 0.0012 & 0.0007 & 0.0001 \\
0.002 & 0.9965 & 0.0012 & 0.0003 \\
0.002 & 0.001 & 0.996 & 0.001 \\
0 & 0 & 0.01 & 0.99
\end{pmatrix}
```

Rows are "from" and columns are "to", in the order calm, trend, volatile, crash. Each row adds up to 1. The last row says that a crash never jumps straight back to calm. It has to pass through volatile first.

If the chance of staying is $T_{ii}$, the average length of a visit is:

```math
\mathbb{E}[\text{visit length}] = \frac{1}{1 - T_{ii}}
```

So calm lasts about $1/0.002 = 500$ orders and a crash about $1/0.01 = 100$.

Over a very long run, the share of time in each regime settles to the vector $\pi$ that satisfies $\pi T = \pi$. Here that is about 48% calm, 24% trend, 25% volatile and 4% crash.

### Layer 2: how jumpy prices are (stochastic volatility)

**Volatility** is the typical size of a price move. In real markets it changes over time and comes in bursts. The generator tracks the logarithm of volatility, $h_t = \ln \sigma_t$, and lets it wander while pulling it back towards the regime's normal level $\theta$:

```math
h_{t+1} = h_t + \kappa\,(\theta - h_t) + \xi\, z_t, \qquad z_t \sim \mathcal{N}(0, 1)
```

- $\kappa = 0.02$ is the strength of the pull, like a spring.
- $\xi = 0.08$ is how much the volatility itself moves around.
- $z_t$ is a random draw from the bell curve.

Working with the logarithm guarantees that $\sigma_t = e^{h_t}$ is never negative.

### Layer 3: the fair price (a random walk)

```math
S_{t+1} = S_t \, \exp\left(\mu + \sigma_t \, \varepsilon_t\right), \qquad \varepsilon_t \sim \mathcal{N}(0, 1)
```

$\mu$ is the **drift**, the general direction. It is zero in calm markets and $-0.0002$ per order in a crash. Over an average 100-order crash, that pushes the price down by roughly $1 - e^{-0.02} \approx 2\%$.

### Layer 4: the orders

Each order is a cancel, a market order or a limit order, with odds that depend on the regime. A limit order is placed around the fair price at a random offset:

```math
P_{\text{buy}} = S_t - (12E - 3), \qquad P_{\text{sell}} = S_t + (12E - 3), \qquad E \sim \text{Exp}(1)
```

Most buyers ask for a little less than the fair price. The $-3$ makes some of them eager enough to pay more than it, which is how limit orders end up crossing.

In a crash, 80% of new orders are sells, 35% of messages are market orders and messages arrive 6 times faster than in calm.

### Arrival times

The gaps between orders are exponential, which is the pattern you get when many people act independently:

```math
\Delta t = \frac{-\ln(1 - U)}{\lambda}, \qquad U \sim \text{Uniform}(0, 1)
```

$\lambda$ is the rate, and it is higher in the busier regimes. Afterwards all the gaps are stretched by one common factor so the average rate is exactly the one you asked for.

### The same seed gives the same market

All the randomness comes from one number, the **seed**. Seed 42 always produces the same orders, so every engine faces an identical test and you can repeat any run.

---

## 5. Measuring latency honestly

**Latency** is how long an order waits for its answer.

### Why averages mislead

If 99 orders take 1 µs and one takes 1000 µs, the average is about 11 µs, which describes none of them. So we use **percentiles**:

- **p50** (the median): half the orders were at least this fast.
- **p99**: 99% were at least this fast. It tells you about the unlucky 1%.

For $n$ sorted latencies $x_{(1)} \le x_{(2)} \le \dots \le x_{(n)}$, the percentile at level $q$ is:

```math
p_q = x_{(\lceil q\,n \rceil)}
```

One in a hundred sounds rare, but at 400,000 orders per second it is 4,000 orders every second.

### Service time and queueing time

The engine handles one order at a time. If an order arrives while it is busy, the order waits. What the trader feels is:

```math
\text{latency} = \text{waiting time} + \text{service time}
```

A tester that sends one order, waits for the reply and then sends the next never creates a queue, so it only ever sees the service time.

### A small example

Orders arrive every 10 µs. Each takes 1 µs, but the engine freezes on the first one for 35 µs.

| Order | Arrives | Starts | Finishes | Real latency | What "send, wait, send" reports |
|---|---|---|---|---|---|
| 1 | 0 | 0 | 35 | **35** | 35 |
| 2 | 10 | 35 | 36 | **26** | 1 |
| 3 | 20 | 36 | 37 | **17** | 1 |
| 4 | 30 | 37 | 38 | **8** | 1 |
| 5 | 40 | 40 | 41 | **1** | 1 |

One freeze hurt four orders. The simple tester noticed one. This exact case is a unit test in [`tests/benchmark.test.ts`](tests/benchmark.test.ts).

### How BenchRank does it

With arrival time $A_i$ and service time $S_i$, the finish time $F_i$ and latency $L_i$ of each order are:

```math
F_i = \max(A_i,\; F_{i-1}) + S_i, \qquad L_i = F_i - A_i
```

An order starts when it has arrived **and** the previous one is done, whichever is later. This is **Lindley's recursion**, and the code is nearly the same as the formula:

```ts
export function openLoopLatencies(serviceNs: number[], arrivalsNs: number[]): number[] {
  let finish = 0;
  return serviceNs.map((service, i) => {
    const start = Math.max(arrivalsNs[i], finish);
    finish = start + service;
    return finish - arrivalsNs[i];
  });
}
```

So the benchmark has two steps. First it runs the engine for real and records how long each order took. Then it replays those measured times against the arrival schedule and works out the queue. The service times are measured and the queueing is calculated from them.

The advantage is precision. Sending an order at an exact microsecond is something a normal computer can't do reliably, and any error would be blamed on the engine.

### Why a busy engine gets slow suddenly

**Utilisation** is the fraction of time the engine is busy:

```math
\rho = \lambda \, \mathbb{E}[S]
```

For orders arriving at random at a steady rate, the Pollaczek-Khinchine formula gives the average wait:

```math
\mathbb{E}[W] = \frac{\lambda \, \mathbb{E}[S^2]}{2\,(1 - \rho)}
```

Two things follow:

- As $\rho$ approaches 1, the denominator approaches 0 and the wait explodes. At 50% busy you divide by 0.5. At 99% busy you divide by 0.01.
- $\mathbb{E}[S^2]$ punishes uneven engines. One slow order does far more damage than its share of the average suggests.

Our arrivals are burstier than this formula assumes, so real waits are worse. Use it for intuition. The benchmark itself relies on the recursion above.

### Sustained rate

"How many orders per second can it handle?" needs a quality bar, or the answer means nothing. BenchRank reports the highest rate at which at least 99% of orders finish within 1 ms:

```math
\lambda^{*} = \max \left\{ \lambda : \Pr(L \le 1\,\text{ms}) \ge 0.99 \right\}
```

It finds this by **bisection**: try a rate, see if it passes, halve the search range, 14 times over.

### Storing latencies in a histogram

Percentiles are read from a histogram in [`src/engine/histogram.ts`](src/engine/histogram.ts), using the same idea as the well-known HdrHistogram. Buckets are narrow for small values and wide for large ones: every doubling, such as 1024 to 2048, is split into 128 equal buckets. The rounding error is therefore always small relative to the value:

```math
\frac{\text{bucket width}}{\text{value}} \le \frac{1}{128} \approx 0.78\%
```

Nanoseconds and seconds fit in the same small array, and it doesn't grow as you record more samples.

### Keeping the timing fair

- **Warm-up.** JavaScript gets faster once the runtime has compiled the busy code. Every engine handles 10,000 throwaway orders before any timing starts.
- **Five trials in rotating order.** No engine always goes first or always follows the slowest one. The trial with the median p99 is reported, so one unlucky garbage-collection pause can't decide a result.
- **Nothing else inside the timer.** Checking and scoring happen afterwards.

---

## 6. Checking the answers

After timing, [`src/engine/verifier.ts`](src/engine/verifier.ts) replays the same commands through the reference book and compares every answer: was the order accepted, who traded with whom, at what price, how many, and how much is left waiting.

```math
\text{correctness} = 1 - \frac{\text{wrong answers}}{\text{total answers}}
```

It also compares the final books. These are the first mistakes it catches with seed 42:

| Engine | Command | Right answer | What it said |
|---|---|---|---|
| Wrong Price | #90: buy 9 at 99.99 | 5 shares at **99.97** | 5 shares at **99.99** |
| Queue Jumper | #139: buy 4 at 100.00 | Trade with order **#116** | Trade with order **#121** |
| Ghost Cancel | Cancel #69 | Rejected, that order is already gone | Accepted |

**Small bugs spread.** Ghost Cancel loses one cancel in fifty, and cancels are about 40% of messages, so under 1% of commands trigger the bug. Yet about 6% of its answers are wrong. Each ghost order stays in the book and later trades with someone it shouldn't, which changes the next trade, and so on.

**One check isn't enough.** Wrong Price ends with a *perfect* final book, because it moves the right number of shares between the right people. Only the prices are wrong. If you compared only the final state, you would miss it.

### Who checks the checker?

If the reference book had a bug, everything built on it would be wrong. So the tests compare it with the Naive Book, which was written separately and shares no matching code. They give identical answers on 25,000 generated commands across five seeds. Another test confirms that no shares appear or vanish over 20,000 commands.

---

## 7. The score

Scoring is in [`src/engine/scoring.ts`](src/engine/scoring.ts). There are three parts: **speed** (333), **stability** (333) and **accuracy** (334).

### Putting different things on one scale

Latency is in nanoseconds and throughput is in orders per second, so first each is converted to a number from 0 to 1:

```math
g(x) = \text{clamp}\left( \frac{\ln(x / x_{\text{worst}})}{\ln(x_{\text{best}} / x_{\text{worst}})},\; 0,\; 1 \right)
```

"Clamp" means anything below 0 becomes 0 and anything above 1 becomes 1. The logarithm makes ratios count: going from 100 µs to 10 µs earns the same as going from 10 µs to 1 µs, because both are 10 times faster.

For these engines, best and worst are 1 µs and 10 ms for p99, and 2,000,000 and 10,000 orders per second for the sustained rate.

### The correctness gate

With $c$ as correctness:

```math
G = c^{10}
```

| Correctness | $G$ |
|---|---|
| 100% | 1.00 |
| 99% | 0.90 |
| 94% | 0.54 |
| 90% | 0.35 |
| 80% | 0.11 |

$G$ multiplies **every** part of the score. Without that, a broken engine could collect full marks for speed. An exchange that is wrong 6% of the time isn't 94% good.

### The three parts

```math
\text{Speed} = 333\,G \cdot \frac{g(p_{99}) + g(\lambda^{*})}{2}
```

```math
\text{Stability} = 333\,G \cdot \frac{R + V}{2}
```

```math
\text{Accuracy} = 334\,G
```

$R$ rewards a short tail. It is 1 when p99 equals p50, and 0 when p99 is 100 times larger:

```math
R = \text{clamp}\left(1 - \tfrac{1}{2}\log_{10}\frac{p_{99}}{p_{50}},\; 0,\; 1\right)
```

$V$ rewards answering in time. With $a$ as the share of orders finished within 1 ms, 90% or less earns nothing:

```math
V = \text{clamp}\left(\frac{a - 0.9}{0.1},\; 0,\; 1\right)
```

### Worked example

Take Indexed Book from the benchmark run in [section 8](#the-benchmark-page): p50 = 401 ns, p99 = 62.0 µs, sustained rate 2,219,000 per second, everything correct and on time.

1. $G = 1^{10} = 1$
2. $g(p_{99}) = \ln(62 / 10000) / \ln(1 / 10000) \approx 0.552$
3. $g(\lambda^{*}) = 1$, since 2,219,000 is above the 2,000,000 ceiling
4. Speed $= 333 \times (0.552 + 1)/2 \approx 258$
5. $R = 0$, because p99 is more than 100 times p50, and $V = 1$
6. Stability $= 333 \times (0 + 1)/2 \approx 167$
7. Accuracy $= 334$

Total: $258 + 167 + 334 = 759$, the number on the screen. Being correct earned most of it. The long tail cost 166 points.

The best and worst values, the 50/50 splits and the power of 10 are choices I made. They are sensible, not universal. Change them and the scores change.

---

## 8. Reading the screens

### The Market page

This is the order book from [section 3](#3-how-the-matching-engine-works), running in your browser on the order flow from [section 4](#4-generating-a-fake-market). Nothing is pre-recorded.

Start with the **ladder**, the column of prices right of centre. It is the order book from section 1. Blue numbers on the left are shares people want to buy at each price. Red numbers on the right are shares for sale. The yellow price is the last trade.

Everything to the left of the ladder is the past, and it scrolls into the present:

- **The coloured bands** show how many shares were waiting at each price over time. Brighter means more. Each band lines up with its row in the ladder.
- **Yellow dots** are trades. A bigger dot is a bigger trade.
- **The yellow line** along the top is the traded price, zoomed out so large moves fit.
- **The white marks** along the bottom are wrong answers. The other four engines receive the same messages as the correct one, and a mark appears whenever one of them disagrees with it.

On the far right is every trade as it happens. "Bought" means the incoming order was a buyer.

**Press "Start a crash".** This forces the Markov chain into its crash regime:

![The market during a crash](docs/images/crash.png)

The price line falls off a cliff and the bands disappear, because the waiting orders are now at old prices far above. The spread widens. All three broken engines start making mistakes at the same moment, because a crash means many more trades and each trade is a chance to get one wrong. The Naive Book lane stays empty: it is slow, but it is never wrong.

A market ends after 30,000 messages and a new one starts with the next seed.

### The Benchmark page

![Benchmark results](docs/images/benchmark.png)

The Market page shows whether engines are *right*. This page shows how *fast* they are, timed on the server. The run above sent 20,000 messages at 400,000 per second with seed 42:

| Engine | Score | p50 | p99 | p99, engine only | Correct |
|---|---|---|---|---|---|
| Indexed Book | **759** | 401 ns | 62.0 µs | 1.3 µs | 100% |
| Naive Book | **452** | 70.7 µs | 2.69 ms | 6.8 µs | 100% |
| Ghost Cancel | **392** | 401 ns | 419.8 µs | 1.3 µs | 94.08% |
| Wrong Price | **249** | 401 ns | 162.8 µs | 2.6 µs | 89.85% |
| Queue Jumper | **111** | 501 ns | 589.8 µs | 1.7 µs | 83.41% |

In the chart, each bar runs from the median to the slowest order in a thousand. The yellow mark is p99 and the hollow circle is p99 for the engine on its own, with no queue. Each step along the scale is ten times slower than the last.

**Look at Naive Book.** Timed on its own, its p99 is 6.8 µs. That sounds fine. With the queue included it is 2.69 ms, about 400 times longer, and past the 1 ms limit. At this rate an order arrives every 2.5 µs on average, and faster in a crash, so a slightly slow engine falls behind and the line keeps growing. Coordinated omission hides exactly this.

**The broken engines are fast.** Two of them match the best median. They still come last, because of the correctness gate.

**Expect the timings to move.** Yours will differ from mine and from one run to the next, p99 most of all, because it depends on when the runtime pauses to clean up memory. The correctness column never changes for a given seed and message count.

---

## 9. What is real and what is sample data

| Page | Data |
|---|---|
| **Market** | The orders are synthetic. The order book, the trades and the mistakes are real output from the engines, computed in your browser. |
| **Benchmark** | Real timings, measured on the server on each run. |
| **Sample competition** | The 12 teams, their members and their raw measurements are invented. |

The sample pages show what a full competition would look like, and each one says the teams are invented. Scores and ranks are computed from the invented measurements with the same scoring function, using latency and throughput limits suited to networked servers.

### The protocols on those pages

A protocol is the format that traders and exchanges use to talk:

- **FIX** is the finance industry's standard message format, in use since the 1990s.
- **REST** is ordinary web requests. Easy to use, with extra overhead on every message.
- **WebSocket** keeps one connection open so both sides can send at any time.

---

## 10. Running it yourself

You need [Node.js](https://nodejs.org) 22.18 or newer. There is no database and there are no API keys.

```bash
git clone https://github.com/rbksh/benchrank.git
cd benchrank
npm install
npm run dev
```

Then open <http://localhost:4028>.

| Command | What it does |
|---|---|
| `npm run bench` | Runs the benchmark in the terminal |
| `npm test` | Runs the tests |
| `npm run type-check` | Checks the types |
| `npm run lint` | Checks the code style |
| `npm run build` then `npm start` | Runs the production version |

The terminal benchmark takes options:

```bash
npm run bench -- --orders 50000 --rate 400000 --seed 7
```

Things worth trying:

- Raise `--rate` step by step and watch Naive Book fall off a cliff.
- Change only `--seed` and see which results hold up.

### The API

The Benchmark page calls one endpoint, and you can call it too:

```bash
curl "https://benchrank.vercel.app/api/benchmark?orders=20000&rate=400000&seed=42"
```

`orders` can be 1,000 to 30,000, `rate` 1,000 to 5,000,000 and `seed` 1 to 1,000,000. Anything else returns a 400 error with an explanation. The limits are there because anyone can call it.

### Adding your own engine

Write a class with two methods:

```ts
export interface MatchingEngine {
  submit(cmd: Command): Ack;
  depth(): { bids: DepthLevel[]; asks: DepthLevel[] };
}
```

Add it to the `CONTESTANTS` list in [`src/engine/contestants.ts`](src/engine/contestants.ts). It will show up in the terminal, on the Market page and on the Benchmark page.

---

## 11. Code map

```text
src/engine/            The benchmark. Plain TypeScript with no dependencies.
  types.ts             Orders, trades, and the interface every engine implements
  orderBook.ts         The reference matching engine
  contestants.ts       One slow engine and three broken ones
  rng.ts               Seeded random numbers
  orderFlow.ts         The fake market
  replay.ts            Queueing and sustained rate
  histogram.ts         Percentiles
  verifier.ts          Answer checking
  scoring.ts           The score out of 1000
  benchmark.ts         Runs all of the above in order
  session.ts           The live market behind the Market page
  describe.ts          Turns orders and mistakes into sentences
src/app/
  api/benchmark/       The HTTP endpoint
  page.tsx             The Market page
  components/          Its ladder, charts and controls
  engine-lab/          The Benchmark page
  leaderboard/         Sample competition: standings
  team-submission-detail/
  protocol-comparison-analytics/
src/data/demoData.ts   The sample teams
scripts/bench.ts       The terminal version
tests/                 Unit tests
```

The website uses Next.js, React and Tailwind CSS, and is hosted on Vercel. The charts are drawn directly on a canvas, with no chart library.

To learn the code, read `types.ts`, then `orderBook.ts`, `replay.ts` and `benchmark.ts`. Together they are about 400 lines and hold most of the ideas.

### Why TypeScript?

The engine can run inside the website, so anyone can try it without installing anything. The cost is speed and control. Real exchanges use C++, Rust, Java or custom hardware, partly because a garbage-collected language can pause at a bad moment. You can see those pauses in the p99 numbers here. The order book design, the queueing maths and the checking are the same in any language.

---

## 12. Limits and next steps

What this version does **not** do:

- **It doesn't accept uploads.** Engines have to be added to the source code. Running strangers' code safely needs an isolated container for each one, with fixed CPU and memory.
- **It doesn't include the network.** Engines are called as functions in the same process. A real exchange also spends time on network cards, the operating system and message parsing.
- **It shares its hardware.** On Vercel other programs use the same machine. Compare engines within one run, not across runs or machines.
- **The market is synthetic.** Its settings were picked by hand to create stress. They weren't fitted to real market data.
- **There are only three order types.** Real exchanges also have stop orders, iceberg orders, auctions and more.

The natural next steps are:

1. A separate load generator that talks to engines over TCP or WebSocket.
2. A container per submission, pinned to its own CPU cores.
3. A database of past runs, so the leaderboard can show real submissions.
4. Replaying recorded market data next to the synthetic flow.

---

## 13. Questions people ask

**What is it, in one sentence?**
It gives several matching engines the same realistic stream of orders, then scores them on how fast, how steady and how correct they are.

**Is it a trading bot?**
No. It doesn't predict prices or place real trades. It tests the machinery that trades pass through.

**What is the most interesting finding?**
Timed on its own, the slow engine answers 99% of orders within 6.8 µs, which sounds fine. Once you count the queue, that became 2.69 ms in the run above, about 400 times longer.

**Why not just use the average latency?**
The average hides rare, long delays, and the rare delays tend to come when the market is busiest.

**How do you know the reference engine is right?**
A second engine, written separately, agrees with it on 25,000 generated commands, and the tests check that no shares are created or lost. That is strong evidence, though not a proof.

**Why does being wrong cost so much?**
Because one mistake corrupts the book and causes more mistakes. A fast wrong answer is worth less than a slow right one.

**Is the leaderboard real?**
No, the teams are invented and labelled that way. The Market and Benchmark pages show real output from the engines.

**Are you really sending 400,000 orders per second?**
No. The engine processes the orders one after another and each one is timed. The 400,000 per second schedule is then applied to those times to work out the queue. [Section 5](#how-benchrank-does-it) explains why.

---

## 14. Glossary

| Term | Meaning |
|---|---|
| **Ask** | An offer to sell |
| **Bid** | An offer to buy |
| **Book depth** | How many shares wait at each price |
| **Coordinated omission** | Missing delays because the tester slowed down along with the system |
| **Fill** | A trade that completes all or part of an order |
| **Garbage collection** | The runtime pausing to free unused memory |
| **Latency** | Time from an order arriving to its answer |
| **Maker / taker** | The order that was waiting / the order that arrived and traded with it |
| **Open loop / closed loop** | Sending on a fixed schedule / sending only after the last reply |
| **p99** | The latency that 99% of orders stay within |
| **Price-time priority** | Best price first, then first come, first served |
| **Regime** | The current mood of the market: calm, trend, volatile or crash |
| **SLO** | Service level objective, the target to meet. Here, 1 ms |
| **Spread** | The gap between the best ask and the best bid |
| **Throughput** | Orders handled per second |
| **Tick** | The smallest price step. Here, 0.01 |

## License

MIT. See [LICENSE](LICENSE).

Built by Shesh Shiromani.
