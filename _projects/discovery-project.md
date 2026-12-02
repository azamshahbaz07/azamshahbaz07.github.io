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
image_caption: "Real output from my hardware simulation: the input image, then the Gaussian, sharpen, and Sobel results. Every pixel matches my Python model."
---

## The Idea

In the Intelligent Biomechanics Lab, I spent months running image processing in Python (thresholding, morphology, contour analysis) on more than 13,000 video frames. It worked, but it was slow, and it got me wondering how cameras and vision chips do the same math in real time.

So for this project, I took one of those operations, a 3×3 image filter, and built it as hardware. The circuit takes in one pixel every clock cycle and puts out one filtered pixel every clock cycle, without ever storing the whole image.

It also fits my ECE Roadmap. I want to work on low-latency hardware, and FPGA design was the biggest gap in my skills.

## Progress Over the Semester

My first pitch was a different project, but I switched to this one because it connected to my lab work and to the hardware skills I wanted to build. In September, I mostly learned the tools: writing Verilog, simulating it with Icarus Verilog, reading waveforms, and running Yosys. That took longer than I expected, which pushed most of the design work into October, when I built the line buffers, the sliding window, and the filter math. November was for testing and results: the Python reference model, the full test suite, planting bugs to check the tests, and the FPGA size estimate.

## The Process

<figure>
  <img src="{{ '/assets/img/filter-pipeline.svg' | relative_url }}" alt="Five-stage pipeline: line buffers, 3x3 window, weighted sums, combine, abs and clamp">
  <figcaption>The five-stage pipeline I designed (diagram I made)</figcaption>
</figure>

I wrote the design in Verilog. It's three modules, about 190 lines in total:

- **Line buffers.** To filter a pixel, you need the pixels above it. Storing the whole image would take a lot of memory, so I only keep the last two rows. On an FPGA, these fit in block RAM.
- **3×3 window.** Nine registers slide across the image, so every cycle the circuit sees a pixel and its eight neighbors.
- **No multipliers.** All the filter weights (1, 2, 4, 5) can be made with shifts and adds, so I didn't need any hardware multipliers. The blur and the Sobel filter also share some of the same sums.
- **Four modes.** Identity, Gaussian blur, sharpen, and Sobel edge detection. For Sobel, I used \|Gx\| + \|Gy\| so there's no square root.
- **Backpressure.** The input and output use a valid/ready handshake. If the next stage isn't ready for a pixel, the whole pipeline pauses and nothing gets lost.

### What the filters actually do

All four filters work the same way. For each pixel, the circuit looks at it and its 8 neighbors, multiplies each one by a weight, and adds them up. The weights are what make each filter different.

- **Identity:** passes the pixel through unchanged. It's a simple way to check that the pipeline moves pixels correctly, without any math involved.
- **Gaussian blur:** averages each pixel with its neighbors. The center gets the most weight (4), the sides less (2), and the corners the least (1), then the total is divided by 16. This smooths out noise and softens edges.
- **Sharpen:** takes 5 times the center pixel and subtracts its 4 direct neighbors. In flat areas these cancel out and the pixel stays the same, but where the brightness changes, the difference gets bigger, so edges and details stand out. It also makes noise more visible, which you can see in the results above.
- **Sobel edge detection:** measures how quickly the brightness changes from left to right (Gx) and from top to bottom (Gy). Flat areas come out black and edges come out white, so the result is an outline of the shapes. The exact edge strength would be √(Gx² + Gy²), but \|Gx\| + \|Gy\| looks almost the same and avoids a square root in hardware.

To check the design, I wrote a reference model in Python with NumPy. It does the same filters straight from the math, and I wrote it differently from the hardware on purpose, so the two wouldn't share the same mistakes. A testbench sends images through the simulated circuit, and a script compares every output pixel to the model.

## Successes and Failures

<figure>
  <img src="{{ '/assets/img/terminal.png' | relative_url }}" alt="Terminal output: 360 of 360 tests passed, all 9 planted bugs caught, all four filter modes match">
  <figcaption>Test run from my project's scripts</figcaption>
</figure>

The hardest part wasn't the math, it was the timing. The second line buffer has to get each pixel from the first buffer exactly one clock after it's read out. If that's off, the window mixes up rows. The edges of the image caused problems too: when the window reaches the right edge, it can't wrap around into the next row.

None of these bugs crash anything. You just get a picture that's slightly wrong, which is easy to miss. So I didn't want to rely on it looking right, and I tested it in two ways:

1. **Checking the output:** 360 tests across 5 image sizes, 9 test patterns (black, white, checkerboard, edges, impulse, random, and more), all 4 modes, plus runs with random stalls on both sides. All 360 pass, and all 335,592 output pixels match the model exactly.
2. **Checking the tests:** A script adds 9 realistic bugs, one at a time (a wrong weight, a missing clamp, ignoring backpressure, a buffer address that's off by one) and checks that the tests fail. They caught all 9.

The main limitation is that I've only run this in simulation. I haven't put it on a real FPGA yet, and since I haven't done place-and-route, I can't give an actual clock speed.

## The Outcome

<figure>
  <img src="{{ '/assets/img/waveform.png' | relative_url }}" alt="Simulated waveform showing valid and ready signals, input pixels, and Sobel output pixels during stalls">
  <figcaption>Waveform from my simulation: the output stays the same whenever the next stage stalls (red bands)</figcaption>
</figure>

| Measurement | Result |
|---|---|
| Throughput | 49,157 cycles for a 256×192 image (49,152 pixels), about **1.0001 cycles per pixel** |
| Time to first output | 519 cycles: two rows plus two pixels to fill the window, plus 5 pipeline stages |
| Correctness | 360/360 tests pass, 335,592 pixels match exactly |
| Test quality | 9/9 planted bugs caught |
| FPGA size estimate (iCE40, 256×256 frames) | 405 LUTs, 288 flip-flops, 2 block RAMs (Yosys 0.71 synthesis) |

The whole filter uses only a small part of a cheap FPGA. Once the pipeline fills up, it keeps pace with the incoming pixels.

<figure>
  <img src="{{ '/assets/img/my-photo-filters.png' | relative_url }}" alt="A photo of a steel water bottle on a desk, shown as the input and after Gaussian blur, sharpen, and Sobel edge detection" loading="lazy">
  <figcaption>A photo I took, run through my hardware simulation (288×384). All four modes match the Python model exactly.</figcaption>
</figure>

## ECE Skills Gained

- **Verilog design:** pipelining, register timing, and fixed-point math with signed values and clamping.
- **Memory trade-offs:** keeping a few rows instead of the whole image, and fitting that memory into block RAM.
- **Interface design:** valid/ready handshaking, the same style used in AXI-Stream.
- **Verification:** comparing against a reference model, testing with random stalls, and planting bugs to see how good my tests are.
- **EDA tools:** simulating with Icarus Verilog, reading waveforms, and using Yosys to estimate FPGA resources.

## Final Thoughts

Overall, this project was a challenge. Learning the tools was slow at first, but by the end I had a working design that passes every test. It also changed how I think about speed. In software, I make the algorithm faster. In hardware, the algorithm is the circuit, so every register, adder, and clock edge is a choice I have to make. It made me more interested in the Systems & Architecture side of ECE and in low-latency hardware.

Next, I want to run it on a real iCE40 FPGA board with a camera, do place-and-route to get the real clock speed, and add more filters, like a median filter.
