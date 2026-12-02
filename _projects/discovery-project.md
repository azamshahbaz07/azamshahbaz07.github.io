---
title: "Discovery Project: Streaming Image-Filter Accelerator"
category: discovery
badge: ECE Discovery Project
featured: true
order: 0
summary: "A Verilog hardware pipeline that blurs, sharpens, and edge-detects images at one pixel per clock, verified bit-for-bit against a Python model."
stack: [Verilog, Icarus Verilog, Yosys, Python, NumPy, iCE40 FPGA]
image: /assets/img/filter-results.png
thumb: /assets/img/filter-sobel.png
image_alt: "Test image and three outputs from the simulated hardware: Gaussian blur, sharpen, and Sobel edge detection"
image_caption: "Real output from my hardware simulation: the input scene and the Gaussian, sharpen, and Sobel results. Every pixel matches the Python reference model."
---

## The Idea

In the Intelligent Biomechanics Lab I spent months running classical image processing (thresholding, morphology, contour analysis) on more than 13,000 video frames in Python. It worked, but it was slow, and it made me wonder how cameras and vision chips do the same math in real time. My pitch for this project was to take one of those operations, a 3×3 image filter, and build it **as hardware**: a circuit that accepts one pixel every clock cycle and outputs a filtered pixel every clock cycle, with no frame stored in memory.

It also fit my ECE Roadmap. Low-latency hardware is where I want to work, and FPGA design was the biggest gap on my list.

## The Process

<figure>
  <img src="{{ '/assets/img/filter-pipeline.svg' | relative_url }}" alt="Five-stage pipeline: line buffers, 3x3 window, weighted sums, combine, abs and clamp">
  <figcaption>The five-stage pipeline I designed (diagram I made)</figcaption>
</figure>

I wrote the design in Verilog as three modules, about 190 lines of RTL in total:

- **Line buffers.** A 3×3 filter needs the pixels above the current one, but storing a whole image is expensive. I store only the **two previous rows**, in memories that synthesize to FPGA block RAM.
- **3×3 window.** Nine registers slide across the image so that every cycle the circuit sees a full neighborhood of pixels.
- **Math without multipliers.** Every kernel weight (1, 2, 4, 5) is built from shifts and adds, so the design needs no hardware multipliers. The Gaussian blur and Sobel edge detector share the same partial sums.
- **Four modes.** Identity, Gaussian blur, sharpen, and Sobel edge detection (\|Gx\| + \|Gy\|, which avoids a square root).
- **Backpressure.** The input and output use a valid/ready handshake. If whatever reads the output isn't ready, the entire pipeline freezes and nothing is lost.

To test it, I wrote a **golden model** in Python with NumPy that computes the same filters directly from the kernel math, structured differently from the hardware on purpose. A testbench streams images through the simulated circuit, and a script compares every output pixel against the model.

## Successes and Failures

<figure>
  <img src="{{ '/assets/img/terminal.png' | relative_url }}" alt="Terminal output: 360 of 360 tests passed, all 9 planted bugs caught, all four filter modes match">
  <figcaption>Verification run from my project's test scripts</figcaption>
</figure>

The hardest part was **timing, not math**. The second line buffer has to receive each pixel from the first buffer one clock *after* that pixel is read out, or the window quietly mixes up rows. Pixels on the edge of the image were another trap: a window that slides off the right edge must not wrap around into the next row. Bugs like these don't crash anything. They just produce a slightly wrong picture.

That's why I didn't trust "it looks right." I built two layers of testing:

1. **Verification:** 360 tests over 5 image sizes, 9 test patterns (black, white, checkerboard, edges, impulse, random, and more), all 4 modes, and runs with random stalls on both handshakes. **All 360 pass, and 335,592 output pixels match the model bit for bit.**
2. **Testing the tests:** a mutation script plants 9 realistic bugs one at a time (a wrong weight, a missing clamp, ignoring backpressure, an off-by-one buffer address) and checks that the test suite fails. **It catches all 9.**

The honest limitation: this project runs in **simulation only**. I haven't put it on a physical FPGA yet, and because I haven't run place-and-route, I don't claim a clock speed.

## The Outcome

<figure>
  <img src="{{ '/assets/img/waveform.png' | relative_url }}" alt="Simulated waveform showing valid and ready signals, input pixels, and Sobel output pixels during stalls">
  <figcaption>Waveform from my simulation trace: the output holds steady whenever the consumer stalls (red bands)</figcaption>
</figure>

| Measurement | Result |
|---|---|
| Throughput | 49,157 cycles for a 256×192 image (49,152 pixels), about **1.0001 cycles per pixel** |
| Latency to first output | 519 cycles: two rows plus two pixels to fill the window, plus 5 pipeline stages |
| Correctness | 360/360 tests, 335,592 pixels bit-exact |
| Test quality | 9/9 planted bugs caught |
| FPGA size estimate (iCE40, 256×256 frames) | 405 LUTs, 288 flip-flops, 2 block RAMs (Yosys 0.71 synthesis) |

The whole filter fits in a small slice of an inexpensive FPGA, and it keeps up with a pixel stream with no slowdown beyond the pipeline fill.

## ECE Skills Gained

- **RTL design in Verilog:** pipelining, register timing, and fixed-point arithmetic with signed values and clamping.
- **Hardware/memory trade-offs:** using line buffers instead of a frame buffer, and mapping memories to block RAM.
- **Interface design:** valid/ready flow control, the same handshake style used in AXI-stream buses.
- **Verification:** golden-model testing, randomized stall testing, and mutation testing to measure test quality.
- **The EDA flow:** simulating with Icarus Verilog, reading waveforms, and synthesizing with Yosys to estimate FPGA resources.

## Final Thoughts

This project changed how I think about "fast." In software, I optimize an algorithm. In hardware, the algorithm *is* the circuit, and every register, adder, and clock edge is a design decision. It strengthened my interest in the Systems & Architecture thread and in low-latency hardware.

Next, I want to run it on a real **iCE40 FPGA board** with a camera input, run place-and-route to measure the actual clock speed, and add more filters such as a median filter.
