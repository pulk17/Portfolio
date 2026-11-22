"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useMotionValue, useSpring, useTransform } from "framer-motion";

/**
 * THE UNIVERSE MAP — hover (or tap) a discipline and it expands into its
 * universe: core topics large and bold in the inner orbit, working knowledge
 * in the middle, the long tail receding into the outer dark. Click any topic
 * and the universe blurs behind a short plain-language explainer: what it is,
 * where I used it, what I read to learn it. Click anywhere to close.
 */

interface Universe {
  key: string;
  name: string;
  thesis: string;
  t1: string[];
  t2: string[];
  t3: string[];
}

interface Info {
  what: string;
  used?: string;
  read?: string;
}

const UNIVERSES: Universe[] = [
  {
    key: "cpp",
    name: "C++",
    thesis: "the language I think in — measured, never vibed",
    t1: ["cache locality", "move semantics", "atomics & memory order", "templates", "RAII", "zero-cost abstractions"],
    t2: ["constexpr / consteval", "LTO + PGO", "SIMD intrinsics", "false sharing", "branch prediction", "custom allocators", "noexcept design", "CRTP", "smart pointers", "rule of five"],
    t3: ["strict aliasing", "placement new", "EBO", "[[likely]] hints", "PMR arenas", "coroutines", "ODR", "ABI stability", "sanitizers", "devirtualization", "structured bindings", "ADL", "type erasure", "SBO", "header hygiene", "perf annotations"],
  },
  {
    key: "upstream",
    name: "geo · databases",
    thesis: "learned under upstream review — ClickHouse, Boost, the STL",
    t1: ["geodesics (Karney)", "WGS84 spheroid", "undefined behaviour", "cross-arch CI", "independent oracles", "ClickHouse functions"],
    t2: ["Newton's method", "floating-point edge cases", "UBSan", "OGC geometry types", "columnar execution", "library conformance tests", "Boost.Geometry", "bit-identical refactors", "numerical stability"],
    t3: ["auxiliary sphere", "reduced length", "antipodal points", "Vincenty's formulae", "PostGIS compatibility", "WKT / GeoJSON", "rotating calipers", "async inserts", "LWG issues", "uses-allocator construction", "Intel IPP", "AArch64 saturation", "fmod sign rules"],
  },
  {
    key: "systems",
    name: "systems / linux",
    thesis: "the machine underneath — where the nanoseconds actually live",
    t1: ["mmap & page cache", "perf & flamegraphs", "io_uring", "NUMA & affinity", "syscall cost", "cache hierarchy"],
    t2: ["hugepages", "epoll", "TLB pressure", "madvise", "the scheduler", "cgroups", "clock sources", "virtual memory", "context switches", "interrupts"],
    t3: ["vDSO", "IRQ steering", "CPU isolation", "transparent hugepages", "rseq", "ftrace", "eBPF probes", "page-fault anatomy", "kernel bypass", "memory barriers", "copy-on-write", "OOM killer", "DMA", "swappiness"],
  },
  {
    key: "algo",
    name: "algorithms",
    thesis: "1,980 rated — the thinking is trained, live-verified above",
    t1: ["dynamic programming", "graph theory", "binary search on answer", "segment trees", "greedy + exchange args", "two pointers"],
    t2: ["DSU", "bitmask DP", "string hashing", "LCA & binary lifting", "number theory", "combinatorics", "probability & EV", "shortest paths", "sliding window", "prefix structures"],
    t3: ["FFT", "convex hull trick", "Mo's algorithm", "HLD", "suffix automaton", "matrix exponentiation", "meet in the middle", "randomization", "interactive problems", "sqrt decomposition", "game theory", "digit DP", "small-to-large", "offline queries"],
  },
  {
    key: "dist",
    name: "distributed",
    thesis: "CI that survives dead workers and bad days",
    t1: ["idempotent jobs", "queues & retries", "artifact pipelines", "fan-out / fan-in", "reproducible runs"],
    t2: ["ATS scrapers", "Web Push (RFC 8291)", "backpressure", "exponential backoff", "health checks", "at-least-once delivery", "webhook security", "object-storage layout", "rate limiting", "graceful drain", "structured logging"],
    t3: ["clock skew", "outbox pattern", "split brain", "poison messages", "dead-letter queues", "blue-green cutovers", "idempotency keys", "circuit breakers", "thundering herd", "leader election", "exactly-once myths", "saga pattern"],
  },
  {
    key: "agents",
    name: "ai agents",
    thesis: "fleets are cheap — harnesses make them trustworthy",
    t1: ["verification harnesses", "ground-truth design", "fleet orchestration", "byte-identical acceptance", "eval loops"],
    t2: ["sandboxing", "context budgeting", "tool design", "deterministic replays", "coverage-guided selection", "cost ceilings", "human-in-the-loop gates", "prompt architecture"],
    t3: ["reward hacking", "drift detection", "prompt-injection surfaces", "artifact provenance", "rollback safety", "hallucination traps", "spec-first prompting", "multi-agent hand-offs", "failure taxonomies", "agent memory design"],
  },
  {
    key: "quant",
    name: "quant / µstructure",
    thesis: "the domain PitchFork lives in",
    t1: ["limit order books", "market microstructure", "latency percentiles", "tick-level replay", "order-flow imbalance"],
    t2: ["spread dynamics", "queue position", "honest backtesting", "ITCH feed anatomy", "price impact", "book pressure", "maker/taker economics", "self-exciting bursts"],
    t3: ["adverse selection", "Hawkes processes", "survivorship bias", "slippage models", "microprice", "tick-to-trade budgets", "inventory risk", "alpha decay", "latency arbitrage", "matching rules"],
  },
];

const INFO: Record<string, Info> = {
  /* ── C++ ── */
  "cache locality": { what: "Arranging data so the CPU finds it in its fastest memory instead of trekking to RAM — often a 100× difference nobody sees in the source code.", used: "PitchFork's biggest single win (1.90×) came from merging two hash maps so one cache line serves both lookups.", read: "Inside the Machine · A Tour of C++" },
  "move semantics": { what: "Transferring ownership of data instead of copying it — C++'s way of making 'give me that' free instead of expensive.", used: "everywhere in PitchFork's hot path; nothing on the parse loop copies.", read: "Effective Modern C++ (items 23–30)" },
  "atomics & memory order": { what: "The rules for how CPU cores see each other's writes — get them wrong and code fails once a week, unreproducibly.", used: "PitchFork's SPSC queue between parser and book threads.", read: "C++ Concurrency in Action, ch. 5" },
  "templates": { what: "Code that writes code at compile time, so abstraction costs nothing at runtime.", used: "PitchFork's engine variants are one template tree — 11 A/B configurations, zero duplicated logic.", read: "Professional C++ · learncpp.com" },
  "RAII": { what: "Resources tied to object lifetime: files, locks, and memory can't leak because scope ends clean up.", used: "the reason PitchFork runs 460M messages without a leak — by construction, not by care.", read: "A Tour of C++" },
  "zero-cost abstractions": { what: "The C++ promise: nice-looking code that compiles to the same machine code as the ugly fast version. Verifying the promise is the actual skill.", used: "every PitchFork abstraction is diffed in Compiler Explorer before it stays.", read: "Beautiful C++" },
  "constexpr / consteval": { what: "Work done by the compiler at build time so runtime never pays for it.", used: "ITCH message-type tables in PitchFork are fully compile-time." },
  "LTO + PGO": { what: "Letting the compiler optimize across files (LTO) and from real run data (PGO).", used: "PitchFork ships -O3 +LTO; PGO was measured and honestly reported as a null result." },
  "SIMD intrinsics": { what: "One instruction operating on many values at once — the CPU's built-in parallelism.", used: "explored for ITCH field parsing; the wins live in the benchmark report." },
  "false sharing": { what: "Two threads fighting over the same cache line by accident — invisible in code, brutal in profile.", used: "why PitchFork's queue indices are padded to separate lines.", read: "C++ Concurrency in Action, ch. 8" },
  "branch prediction": { what: "The CPU guesses which way your if goes; a wrong guess costs ~15 cycles. Hot loops are shaped around the guess.", used: "the lazy re-anchor fix (2,646→825ns) works because the common case became one predictable branch." },
  "custom allocators": { what: "Replacing general-purpose memory allocation with pools shaped to your workload.", used: "PitchFork pre-sizes its order map for a full session — zero rehashes at peak." },
  "noexcept design": { what: "Marking what can't throw, so the compiler drops exception scaffolding from the hot path.", used: "PitchFork's parse loop is noexcept end to end." },
  "CRTP": { what: "A template trick giving polymorphism without virtual-call overhead.", used: "engine variants dispatch statically — the benchmark measures the strategy, not vtables." },
  "smart pointers": { what: "Ownership encoded in the type: who frees this is answered by the compiler, not by comments.", read: "Effective Modern C++ (items 18–22)" },
  "rule of five": { what: "If a class manages a resource, five special functions must agree with each other about it.", read: "learncpp.com · Professional C++" },
  sanitizers: { what: "Compiler modes that catch memory bugs and data races at runtime — pain now instead of production later.", used: "PitchFork's CI runs ASan/UBSan on every variant." },
  coroutines: { what: "Functions that pause and resume — async code that reads straight.", read: "C++ Concurrency in Action, 2nd ed." },
  "PMR arenas": { what: "Polymorphic memory resources — swapping allocation strategy without rewriting containers." },
  "strict aliasing": { what: "The compiler assumes different types don't overlap in memory; violate it and optimized builds break mysteriously." },
  "placement new": { what: "Constructing objects into memory you already own — the primitive under every pool allocator." },
  EBO: { what: "Empty-base optimization: stateless policy classes take zero bytes if you inherit them." },
  "[[likely]] hints": { what: "Telling the compiler which branch is hot so it lays out code for the common path." },
  ODR: { what: "One-definition rule — why the same inline function in two translation units must be identical, and the linker errors when it isn't." },
  "ABI stability": { what: "Why compiled libraries keep working across versions — and why std::string in an interface is a commitment." },
  devirtualization: { what: "The compiler proving a virtual call has one target and inlining it — abstraction refunded." },
  "structured bindings": { what: "auto [a, b] = pair — unpacking without ceremony." },
  ADL: { what: "Argument-dependent lookup: how the compiler finds the right function by where its arguments live. Powerful; occasionally haunted." },
  "type erasure": { what: "Hiding concrete types behind a uniform interface without inheritance — std::function is the famous one." },
  SBO: { what: "Small-buffer optimization: short strings and small callables live inline, skipping the heap entirely." },
  "header hygiene": { what: "Keeping compile times sane in template-heavy code — includes minimal, definitions where they belong." },
  "perf annotations": { what: "Source-level markers so profiler output maps to the code you actually wrote." },

  /* ── geo · databases ── */
  "geodesics (Karney)": { what: "The shortest path between two points on an ellipsoid, solved Karney's way, which converges even where older methods give up.", used: "ClickHouse's lengthSpheroid is built on it; fixing it on ARM took two Boost patches.", read: "Karney, 'Algorithms for geodesics' (2013) · GeographicLib docs" },
  "WGS84 spheroid": { what: "The squashed-ball model of Earth that GPS uses. On long routes, sphere and spheroid answers differ by kilometres.", used: "the globe in the upstream chapter compares the two live." },
  "undefined behaviour": { what: "Code that C++ gives no meaning to. It can pass every test on one CPU and fail on the next.", used: "a negative double cast to unsigned in Boost: correct on x86 by luck, 175 km wrong on Graviton." },
  "cross-arch CI": { what: "Running tests on more than one CPU architecture, because x86 hides some bugs that ARM exposes.", used: "ClickHouse's Graviton fast test caught the Boost bug that x86 CI never could." },
  "independent oracles": { what: "Checking a library against a second implementation that shares none of its code. When they disagree, one of them has a bug.", used: "a separate bisection geodesic solver found Boost's NaN bug: 186,902 NaNs in 9.6M segments." },
  "ClickHouse functions": { what: "Adding SQL functions to a columnar database used at massive scale, with the docs, tests and CI that requires.", used: "lengthCartesian/Spherical/Spheroid, polygon functions, regex group names, GeoJSON (in review)." },
  "Newton's method": { what: "Finding a root by following the slope. It converges fast, but only if the derivative is actually computed.", used: "Boost's Karney inverse had a derivative that was always zero, so Newton never ran. Fixed: ~4× faster." },
  "library conformance tests": { what: "Tests that pin a standard library to the exact wording of the C++ standard.", used: "microsoft/STL tests for LWG-4267 (uses-allocator construction for tuples of references)." },
  "bit-identical refactors": { what: "Proving a fix changes nothing it shouldn't, by comparing raw output bits across millions of inputs.", used: "the sin_cos_degrees fix: 4.17M angles bit-identical on x86." },

  /* ── systems ── */
  "mmap & page cache": { what: "Mapping a file straight into memory and letting the kernel's cache do the reading — often faster than 'fast' async IO.", used: "how PitchFork ingests 20 GB of tape; it beat io_uring on this workload and the loss is published.", read: "OSTEP, ch. on virtual memory" },
  "perf & flamegraphs": { what: "Sampling where CPU time actually goes and drawing it — the difference between guessing and knowing.", used: "every PitchFork claim starts as a flamegraph diff." },
  io_uring: { what: "Linux's modern async IO: submit and complete work through shared-memory rings, syscalls mostly optional.", used: "weeks of study, honestly reported as slower than mmap for tape ingest — the write-up is in the lab." },
  "NUMA & affinity": { what: "On multi-socket machines, memory has a home team; pinning threads near their data avoids paying for away games.", read: "Inside the Machine" },
  "syscall cost": { what: "Crossing into the kernel costs ~hundreds of nanoseconds — hot loops are designed to not ask.", used: "PitchFork's parse loop makes zero syscalls." },
  "cache hierarchy": { what: "L1 in 4 cycles, RAM in ~300 — modern performance is mostly about which of these you hit.", read: "Inside the Machine" },
  hugepages: { what: "Bigger memory pages, fewer TLB misses — free speed for large mapped files." },
  epoll: { what: "Watching thousands of sockets with one syscall — the engine under every Linux event loop.", read: "TCP/IP Illustrated vol. 1 for what's under it" },
  "TLB pressure": { what: "The cache of address translations; blow it and every memory access quietly doubles." },
  madvise: { what: "Telling the kernel how you'll read memory (sequentially, soon, never again) so it prefetches right.", used: "part of why mmap won the ingest benchmark." },
  "the scheduler": { what: "How Linux decides who runs — and why a latency-critical thread wants isolation from it.", read: "OSTEP, scheduling chapters" },
  cgroups: { what: "The kernel's resource fences — what containers actually are underneath.", used: "GSoC CI runners are budgeted with them." },
  "clock sources": { what: "Where nanosecond timestamps come from, and which ones lie under virtualization.", used: "learned the hard way benchmarking PitchFork inside WSL." },
  "virtual memory": { what: "Every process gets a private fake address space; the kernel juggles the real one.", read: "OSTEP — the best book on this, period" },
  "context switches": { what: "Swapping which thread runs costs microseconds — an eternity when your budget is 153ns." },
  interrupts: { what: "Hardware tapping the CPU on the shoulder; where latency spikes go to hide." },
  "eBPF probes": { what: "Safe little programs injected into the running kernel to observe anything — tracing without stopping." },
  "kernel bypass": { what: "HFT's endgame: the network card writes packets straight into userspace, kernel not invited." },
  "memory barriers": { what: "Fences stopping CPU reordering at the exact spots correctness requires it — and nowhere else.", read: "C++ Concurrency in Action" },
  "copy-on-write": { what: "fork() is cheap because pages are shared until someone writes — then quietly duplicated." },
  "page-fault anatomy": { what: "What actually happens between touching an unmapped address and the kernel handing you the page." },
  "OOM killer": { what: "When memory runs out, Linux picks a victim. Production systems are designed so it's never them." },

  /* ── algorithms ── */
  "dynamic programming": { what: "Breaking a huge problem into overlapping subproblems and never solving the same one twice.", used: "bread and butter of the 1,980 rating — dozens of contest DPs.", read: "CP4 · CSES problem set" },
  "graph theory": { what: "Modeling anything with relationships — networks, dependencies, states — and traversing it correctly.", read: "Competitive Programmer's Handbook" },
  "binary search on answer": { what: "When you can't compute the answer but can check a guess, binary search the guess — turns impossible into log n checks.", used: "a contest staple; also how PitchFork's benchmark finds sustainable throughput." },
  "segment trees": { what: "A structure answering 'what's the max/sum in this range' in log time while values keep changing.", used: "the tick-ladder in PitchFork is its close cousin.", read: "YouKnowWho Academy's tree" },
  "greedy + exchange args": { what: "Taking the locally best choice — plus the proof technique that shows it's globally safe.", read: "How to Think About Algorithms" },
  "two pointers": { what: "Two indices sweeping a sequence in one pass where nested loops would take two." },
  DSU: { what: "Union-Find: near-constant-time 'are these connected?' — the backbone of Kruskal and friends." },
  "bitmask DP": { what: "Using an integer's bits as a set to do DP over subsets — exponential problems at 2ⁿ instead of n!." },
  "string hashing": { what: "Comparing strings in O(1) by comparing fingerprints — with the collision math to trust it." },
  "LCA & binary lifting": { what: "Jumping up a tree in powers of two — ancestor queries in log time." },
  "number theory": { what: "Modular arithmetic, primes, gcd tricks — the substrate of half of contest math." },
  combinatorics: { what: "Counting without enumerating — n-choose-k under a modulus, stars and bars, inclusion-exclusion." },
  "probability & EV": { what: "Expected-value arguments that solve problems brute force can't touch.", read: "Green Bible (quant interviews) · CP4" },
  "shortest paths": { what: "Dijkstra, Bellman-Ford, 0-1 BFS — and knowing which one the constraints are hinting at." },
  "sliding window": { what: "Maintaining an invariant over a moving range — O(n) where the naive answer is O(n²)." },
  "prefix structures": { what: "Precomputed running sums/xors making any range query O(1)." },
  FFT: { what: "Multiplying polynomials in n log n — convolution problems fall to it.", read: "CP4, hard sections" },
  "convex hull trick": { what: "DP optimization: when transitions are lines, query the lower envelope instead of every line." },
  "Mo's algorithm": { what: "Answering offline range queries by sorting them cleverly — sqrt decomposition in disguise." },
  HLD: { what: "Heavy-light decomposition: path queries on trees by cutting them into chains segment trees can eat." },
  "suffix automaton": { what: "The compressed structure of every substring of a string — linear size, superpowers." },
  "matrix exponentiation": { what: "Linear recurrences at step 10¹⁸ by squaring matrices log-many times." },
  "meet in the middle": { what: "Splitting 2⁴⁰ into two 2²⁰s that shake hands — exponential halved into feasible." },
  randomization: { what: "Algorithms that are fast because they flip coins — and the probability bounds that make it safe." },
  "interactive problems": { what: "Contests where the judge answers your queries — strategy under a question budget." },
  "game theory": { what: "Grundy numbers and XOR piles — who wins when both sides play perfectly." },
  "digit DP": { what: "Counting numbers with a property up to 10¹⁸ by walking their digits." },

  /* ── distributed ── */
  "idempotent jobs": { what: "Designing work so running it twice is harmless — the property that makes retries safe instead of scary.", used: "every sample-platform CI job; a dead worker costs a retry, not a corrupt run." },
  "queues & retries": { what: "Decoupling producers from workers with a buffer, plus the discipline of what happens when work fails.", used: "the spine of CCExtractor's CI." },
  "artifact pipelines": { what: "Every job's outputs preserved in object storage so any verdict can be reproduced later.", used: "built for sample-platform on GCS — PR #1094." },
  "fan-out / fan-in": { what: "One event spawning parallel work per platform, then gathering the verdicts back into one answer.", used: "Linux and Windows CI runners fan out from one webhook." },
  "reproducible runs": { what: "Same inputs, same environment, same answer — the property debugging depends on.", used: "the whole point of the sample-platform artifact design." },
  backpressure: { what: "When consumers can't keep up, telling producers to slow down instead of silently drowning.", read: "DDIA, ch. 11" },
  "exponential backoff": { what: "Retrying with growing delays plus jitter, so a hiccup doesn't become a self-inflicted DDoS." },
  "health checks": { what: "Machines asking each other 'are you actually okay?' — and the art of not lying." },
  "at-least-once delivery": { what: "Messages may arrive twice, so handlers must not care — the honest contract most queues give you.", read: "DDIA — the exactly-once discussion" },
  "webhook security": { what: "Signature verification so 'GitHub called' can be trusted.", used: "audited and hardened on sample-platform during the qualification phase." },
  "object-storage layout": { what: "Keying GCS/S3 paths so lifecycle, lookup, and cost all stay sane at scale.", used: "sample-platform's artifact store." },
  "rate limiting": { what: "Budgeting requests per caller — and the bypass bugs that happen when identity is guessed from headers.", used: "found real bypasses in sample-platform's limiter; reported with fixes." },
  "graceful drain": { what: "Shutting a worker down by finishing its work first — deploys without dropped jobs." },
  "structured logging": { what: "Logs as data, not prose — the difference between grep-and-pray and answering questions." },
  "clock skew": { what: "Machines disagree about what time it is; ordering events by timestamp is a trap.", read: "DDIA, ch. 8" },
  "outbox pattern": { what: "Writing the message and the DB row in one transaction so they can't disagree." },
  "split brain": { what: "Two halves of a cluster both think they're in charge — the failure consensus protocols exist for." },
  "dead-letter queues": { what: "Where messages that keep failing go to be studied instead of retried forever." },
  "poison messages": { what: "One malformed input crashing every worker that touches it — why retry limits exist." },
  "circuit breakers": { what: "Failing fast when a dependency is down instead of queueing doom." },
  "exactly-once myths": { what: "Why 'exactly-once delivery' is marketing, and idempotency is the real mechanism.", read: "DDIA" },
  "thundering herd": { what: "Everyone retrying at the same instant — the outage after the outage." },
  "leader election": { what: "Picking exactly one coordinator without a coordinator — harder than it sounds." },

  /* ── agents ── */
  "verification harnesses": { what: "Automated systems that check AI output against ground truth before anything ships — the engineering that makes agents usable.", used: "designed the dual-platform harness for CCExtractor's 161 GB library: two production builds, byte-identical output required." },
  "ground-truth design": { what: "Deciding what 'correct' even means, and encoding it so a machine can check it.", used: "the harness's truth is the production decoder's own output — regenerated, hashed, on both platforms." },
  "fleet orchestration": { what: "Running many agents in parallel with budgets, hand-offs, and a merge discipline.", used: "the sample-library optimization ran as coordinated agent fleets over weeks." },
  "byte-identical acceptance": { what: "The strictest possible bar: output must match to the byte on every platform, or the change is discarded.", used: "why 0 regressions shipped out of the whole optimization." },
  "eval loops": { what: "Measure, change, re-measure — treating agent behavior like any other benchmark." },
  sandboxing: { what: "Agents run where mistakes can't escape — filesystem, network, and cost all fenced." },
  "context budgeting": { what: "Feeding a model exactly what it needs — too little fails, too much drowns the signal." },
  "tool design": { what: "The API an agent can call determines what it can do safely — narrow verbs, verifiable results." },
  "deterministic replays": { what: "Same seed, same tape, same failure — debugging agents like debugging engines.", used: "this site's order-flow sim is seeded for the same reason." },
  "coverage-guided selection": { what: "Choosing test inputs by the code they exercise, not by vibes.", used: "gcov-instrumented builds picked 28 replacement samples worth +39% coverage." },
  "cost ceilings": { what: "Hard budgets on tokens and compute — a fleet that can't overspend." },
  "human-in-the-loop gates": { what: "The irreversible steps route through a person; everything else flows." },
  "prompt architecture": { what: "Specs, constraints, and examples arranged so the model's job is unambiguous." },
  "reward hacking": { what: "Agents optimizing the metric instead of the goal — why harnesses check outcomes, not effort." },
  "drift detection": { what: "Noticing when behavior changes under you — models update, prompts rot." },
  "prompt-injection surfaces": { what: "Any text an agent reads is a potential instruction — inputs are threat models now." },
  "artifact provenance": { what: "Every accepted change traceable to the run, inputs, and checks that produced it.", used: "the harness logs enough to reconstruct any verdict." },
  "rollback safety": { what: "Every automated change reversible — originals archived before anything is touched.", used: "full backups before a single byte of the sample library moved." },

  /* ── quant ── */
  "limit order books": { what: "The data structure at the heart of every exchange: standing buy and sell orders at every price, matched as they cross.", used: "PitchFork maintains one for 6,307 NASDAQ symbols simultaneously; the hero above is a living one." },
  "market microstructure": { what: "How markets actually work second to second — spreads, queues, priority rules — beneath the price charts.", read: "Green Bible + papers; the OFI study in the lab is applied microstructure" },
  "latency percentiles": { what: "Averages hide disasters; p99.9 is where trading systems live or die.", used: "the 2,646→825ns hunt was a p99.9 story — the median never moved." },
  "tick-level replay": { what: "Re-running a full trading day event by event, deterministically.", used: "PitchFork replays 459.8M real ITCH messages in 51.6 seconds." },
  "order-flow imbalance": { what: "Measuring pressure from arriving buys vs sells to predict short-horizon moves.", used: "built and tested it: 55.28% directional accuracy over 5.9M samples — and still unprofitable after spread. Published both halves." },
  "spread dynamics": { what: "The bid-ask gap breathing with volatility and information — the market's real-time price of certainty." },
  "queue position": { what: "Your place in line at a price level decides if a fill is a gift or adverse selection." },
  "honest backtesting": { what: "Testing a strategy on history without accidentally letting it peek at the future — harder than it sounds.", used: "the OFI study's whole design; its honesty is the point." },
  "ITCH feed anatomy": { what: "NASDAQ's raw binary protocol — every add, cancel, and execution, ~46 bytes at a time.", used: "PitchFork parses all 12 message types at 8.91M/s." },
  "price impact": { what: "Your own order moves the price against you — the cost that eats naive strategies." },
  "book pressure": { what: "Reading imminent direction from the shape of resting liquidity." },
  "maker/taker economics": { what: "Exchanges pay you to rest orders and charge you to take them — fee structure as strategy." },
  "self-exciting bursts": { what: "Activity begets activity; order arrivals cluster like aftershocks.", used: "this site's hero sim uses a Hawkes-style process for exactly that texture." },
  "adverse selection": { what: "The orders that fill instantly are the ones you'll regret — informed flow finds stale quotes." },
  "Hawkes processes": { what: "The point-process math behind clustered arrivals — earthquakes and order flow share it." },
  "survivorship bias": { what: "Backtests on today's index secretly exclude everyone who died — free, fake alpha." },
  microprice: { what: "A fair value that weights the mid by book imbalance — often ahead of the mid itself." },
  "tick-to-trade budgets": { what: "The full nanosecond budget from packet-in to order-out — the number HFT firms actually compete on." },
  "latency arbitrage": { what: "Being first to react to public information — the race that makes nanoseconds worth millions." },
  "matching rules": { what: "Price-time priority, auctions, halts — the exchange's rulebook, exploitable only if you actually know it." },
};

/* layout space: 100 × 60, mapped onto the container */
const CX = 50;
const CY = 28;

const wob = (a: number, b: number) => {
  const s = Math.sin(a * 137.31 + b * 71.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

function place(count: number, rx: number, ry: number, seed: number, phase: number) {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const ang = phase + (i / count) * Math.PI * 2 + wob(seed, i) * 0.13;
    pts.push({
      x: Math.min(93, Math.max(7, CX + Math.cos(ang) * rx * (1 + wob(seed, i + 40) * 0.08))),
      y: Math.min(56.5, Math.max(4, CY + Math.sin(ang) * ry * (1 + wob(seed, i + 80) * 0.1))),
    });
  }
  return pts;
}

function filament(x2: number, y2: number, seed: number, k: number) {
  const mx = CX + (x2 - CX) * 0.45 + wob(seed, k) * 6;
  const my = CY + (y2 - CY) * 0.4 + wob(seed, k + 5) * 5;
  return `M${CX},${CY} Q${mx},${my} ${x2},${y2}`;
}

export default function SkillUniverse() {
  const [active, setActive] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef);
  useEffect(() => () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }, []);

  /* zero-gravity tilt: motion values + springs — no re-renders, no snapping.
     leaving the container just lets the springs glide home. */
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [4.5, -4.5]), { stiffness: 55, damping: 16 });
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-6.5, 6.5]), { stiffness: 55, damping: 16 });

  const pick = (i: number) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setActive(i);
    setSel(null);
  };
  /* hover switches with intent (a beat of delay) so grazing the chip row
     doesn't reset the universe */
  const hoverPick = (i: number) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (i === active) return;
    hoverTimer.current = setTimeout(() => pick(i), 160);
  };
  const cancelHover = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
  };

  const u = UNIVERSES[active];
  const seed = active * 17 + 3;
  const p1 = place(u.t1.length, 26, 13, seed, -0.4);
  const p2 = place(u.t2.length, 37.5, 20, seed + 1, 0.25);
  const p3 = place(u.t3.length, 46, 26.5, seed + 2, 0.7);
  const info = sel ? INFO[sel] : null;

  /* Each word carries its own parallax depth. Depth used to live on three
     full-size `inset-0` layers, but those covered the whole stage and ate
     every pointer event, so the crosshair could never lock onto a topic.
     Outer span = position + Z, inner button = the float animation. */
  const word = (
    w: string,
    i: number,
    p: { x: number; y: number },
    cls: string,
    style: React.CSSProperties,
    delay: number,
    z: number,
  ) => (
    <motion.span
      key={w}
      className="absolute"
      style={{
        left: `${p.x}%`,
        top: `${(p.y / 60) * 100}%`,
        transform: `translate(-50%, -50%) translateZ(${z}px)`,
        transformStyle: "preserve-3d",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay, duration: 0.4 }}
    >
      <button
        type="button"
        data-cursor
        onClick={() => setSel(w)}
        className={`block cursor-pointer whitespace-nowrap transition-colors ${cls}`}
        style={{
          animation: `floaty ${(5.5 + wob(i, 3) * 2.2).toFixed(2)}s ease-in-out ${(wob(i, 7) * -4).toFixed(2)}s infinite`,
          ...style,
        }}
      >
        {w}
      </button>
    </motion.span>
  );

  return (
    <div>
      {/* discipline selectors */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Disciplines" onMouseLeave={cancelHover}>
        {UNIVERSES.map((s, i) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={i === active}
            data-cursor
            onMouseEnter={() => hoverPick(i)}
            onMouseLeave={cancelHover}
            onFocus={() => pick(i)}
            onClick={() => pick(i)}
            className={`border px-4 py-2.5 font-mono text-[12.5px] tracking-wide transition-all duration-300 ${
              i === active
                ? "border-signal/70 bg-signal/10 text-signal"
                : "border-line bg-panel/30 text-dim hover:border-line-2 hover:text-bone"
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {/* the universe */}
      <div
        ref={stageRef}
        className={`relative mt-6 h-[460px] overflow-hidden border border-line bg-panel/20 md:h-[580px] ${inView ? "" : "anim-paused"}`}
        style={{ perspective: 1100 }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - rect.left) / rect.width - 0.5);
          py.set((e.clientY - rect.top) / rect.height - 0.5);
        }}
        onPointerLeave={() => {
          px.set(0);
          py.set(0);
        }}
      >
        {mounted && (
          <AnimatePresence>
            <motion.div
              key={u.key}
              className="absolute inset-0"
              style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
              initial={{ opacity: 0, scale: 1.03, filter: "blur(12px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.985, filter: "blur(8px)" }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* filaments — the deepest layer */}
              <svg
                viewBox="0 0 100 60"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
                style={{ transform: "translateZ(-30px)" }}
                aria-hidden
              >
                {p1.map((p, i) => (
                  <motion.path
                    key={"a" + i}
                    d={filament(p.x, p.y, seed + i, 1)}
                    fill="none"
                    stroke="#8fe8ff"
                    strokeOpacity="0.3"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, delay: 0.1 + i * 0.06 }}
                  />
                ))}
                {p1.map((p, i) => (
                  <motion.path
                    key={"b" + i}
                    d={filament(p.x, p.y, seed + i, 9)}
                    fill="none"
                    stroke="#4a7c8c"
                    strokeOpacity="0.25"
                    strokeWidth="0.8"
                    vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.1, delay: 0.16 + i * 0.06 }}
                  />
                ))}
                {p2.map((p, i) => (
                  <motion.path
                    key={"c" + i}
                    d={filament(p.x, p.y, seed + i + 30, 4)}
                    fill="none"
                    stroke="#31404b"
                    strokeOpacity="0.35"
                    strokeWidth="0.7"
                    vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.2, delay: 0.25 + i * 0.05 }}
                  />
                ))}
              </svg>

              {/* center — mid depth */}
              <div
                className="pointer-events-none absolute z-20 text-center"
                style={{
                  left: `${CX}%`,
                  top: `${(CY / 60) * 100}%`,
                  transform: "translate(-50%, -50%) translateZ(20px)",
                }}
              >
                <div
                  className="text-2xl font-semibold tracking-tight text-bone glow-signal md:text-3xl"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {u.name}
                </div>
                <div className="mt-1 max-w-[34ch] font-mono text-[10.5px] text-amber"><span>{"// "}</span>{u.thesis}</div>
              </div>

              {/* parallax depth rides on each word, not on a covering layer */}
              {u.t1.map((w, i) =>
                word(
                  w,
                  i,
                  p1[i],
                  "text-[15px] font-semibold text-bone hover:text-signal md:text-[19px]",
                  { fontFamily: "var(--font-display)", textShadow: "0 0 18px rgba(143,232,255,0.25)" },
                  0.15 + i * 0.06,
                  46,
                ),
              )}
              {u.t2.map((w, i) =>
                word(w, i, p2[i], "font-mono text-[11px] text-dim hover:text-bone md:text-[12.5px]", {}, 0.3 + i * 0.04, 8),
              )}
              {u.t3.map((w, i) =>
                word(w, i, p3[i], "hidden font-mono text-[10.5px] text-graphite hover:text-dim md:block", {}, 0.42 + i * 0.03, -40),
              )}
            </motion.div>
          </AnimatePresence>
        )}

        {/* deep-dive overlay: blurs the universe, stays until clicked away */}
        <AnimatePresence>
          {sel && (
            <motion.div
              className="absolute inset-0 z-40 flex items-center justify-center bg-void/50 p-5 backdrop-blur-md"
              onClick={() => setSel(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
            >
              <motion.div
                className="w-full max-w-[540px] border border-signal/30 bg-panel/95 p-6 md:p-8"
                onClick={(e) => e.stopPropagation()}
                initial={{ scale: 0.96, y: 8 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.97, y: 4 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                <div className="hud-label mb-3">
                  {u.name} <span className="text-graphite">·</span> deep dive
                </div>
                <h4
                  className="text-2xl font-semibold tracking-tight text-signal"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {sel}
                </h4>
                {info ? (
                  <>
                    <p className="mt-4 text-[14px] leading-relaxed text-dim">{info.what}</p>
                    {info.used && (
                      <p className="mt-3 text-[13px] leading-relaxed text-dim">
                        <span className="font-mono text-[11px] tracking-widest text-signal uppercase">where I used it · </span>
                        {info.used}
                      </p>
                    )}
                    {info.read && <p className="annotation mt-3">sourced from {info.read}</p>}
                  </>
                ) : (
                  <p className="mt-4 text-[14px] leading-relaxed text-dim">
                    A deep cut — no card written yet. Ask me about it in person; that&apos;s more fun anyway.
                  </p>
                )}
                <div className="mt-5 font-mono text-[10px] tracking-widest text-graphite uppercase">
                  click anywhere to close
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="pointer-events-none absolute right-3 bottom-2.5 z-30 font-mono text-[10px] text-graphite">
          size = how hard you can push me on it · click any topic
        </div>
      </div>
    </div>
  );
}
