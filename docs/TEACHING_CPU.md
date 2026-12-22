# Educational Emulator

Open `/#emulator` from Resources, the command palette or Reverse Engineering. No file is required. This original teaching machine models two unsigned 8-bit registers, an instruction index (IP), a stack depth (SP), three flags, 16 data bytes and an eight-byte last-in-first-out stack. Data cells show hexadecimal values with decimal indices. The instruction set is independent of x86. No third-party emulator is bundled.

## Try the exercises

- **Carry and stack** saves 250, adds 6 and restores the saved value into register B. Break before instruction 3. A should read zero, carry and zero should be set, and the stack should still hold 250. After the store, memory cell 2 reads FA.
- **Count down** adds three pairs. Pause at the conditional jump and check the zero flag. The last jump falls through. The value 6 passes through memory cell 4 into B.
- **Instruction budget** demonstrates a longer loop. Pause while running or let it reach the 64-step limit. Select a step in history to compare its register state with the preceding step. The live CPU stays at the latest step.

Step advances one instruction even at a breakpoint. Run stops before checked lines. Clear a breakpoint or step beyond it to resume. Pause allows a pending step to finish. Reset or changing exercise discards the previous state. Learning mode adds register and flag reminders.

## Boundaries

The [engine](../src/engines/teaching.ts) owns the fixed instruction lists. Only ADD and DEC update flags. Z means a zero result, C means unsigned carry or borrow, and N reflects the highest result bit. HALT leaves IP on the terminal instruction. A [dedicated worker controller](../src/workers/teaching.ts) sends only the exercise number and next step number. The worker rejects additional fields, non-sequential steps, exercise changes and out-of-range values. No decoder or investigation record is imported into the worker. There is no binary loader, host API bridge, file access, networking or command execution.

Each session allows 64 instructions plus the initial snapshot. A worker limits measured processing time to 100 ms in total. The controller allows one pending operation, a three-second response deadline and 25 seconds per continuous run. Browser scheduling can delay timers or end a background run. Completion, timeout, reset, navigation and Clear Session terminate the worker. These resource limits provide no isolation guarantee for hostile software. Never use this module to run samples.
