# Sample Library

Open `/#samples` and search by lesson, format or workspace. **Start Analysis** opens the recommended view. Quick inspection follows the usual replacement rules. Create a case first to keep evidence across file changes. The emulator keeps file analysis separate and accepts only its own three exercises.

| Exercise | First view | Check |
| --- | --- | --- |
| Suspicious Invoice | Overview | Inspect the string at byte 77 and compare the block at 4096 with the zero-filled tail. |
| Windows PE64 | PE Inspector | Find the fictional training.dll import. Map RVA 0x1000 to file byte 512. |
| Windows PE32 | PE Inspector | Compare the 32-bit image base with PE64. The register instructions match. |
| Linux ELF64 | Disassembly | Start at .text to see both routines. Entry VA 0x401004 calls 0x401000. |
| Arithmetic Example | Disassembly | Compare MOV, ADD and the conditional jump after CMP. |
| Conditional Logic | Disassembly | Compare the two unsigned paths for 7 and 8. |
| Multiple Functions | Disassembly | Trace the call from section offset 0 to 6 through Cross-References and Call Graph. |
| Loop Example | Disassembly | Select count in Control Flow. JNE goes back from section offset 21 to 16. Compare with Pseudocode. |
| Unicode Example | Strings | Compare UTF-8 at byte 0 with UTF-16LE text at byte 66. |
| Binary Comparison | Comparison | Step through the two changes at offsets 9 and 32. Both files are 64 bytes long. |
| Educational Emulator | Educational Emulator | Step through carry and stack, a countdown and the instruction budget. |

## Reference evidence

The [typed manifest](../src/app/library.ts) combines sample metadata with [SHA-256 values](../src/data/lessons/sha256.json). Digests cover the complete file bytes in A/B order or the UTF-8 JSON serialization of the emulator exercise array. The [fixture generators](../src/app/fixtures.ts) build records in memory. The PE images declare a fictional import. The ELF images omit loadable segments. All exercise instructions are data for the static decoder.

The [original sources](../src/data/lessons/) include three GCC examples and two Intel assembly examples. For example, from the repository root, compare the emitted object with the [independent reference checks](../tests/unit/library.test.ts).

```sh
work=$(mktemp -d)
gcc -g -O1 -fno-if-conversion -fno-reorder-blocks -fcf-protection=none -fno-asynchronous-unwind-tables -c src/data/lessons/linux.c -o "$work/linux.o"
objdump -dl -Mintel "$work/linux.o"
objcopy -O binary --only-section=.text "$work/linux.o" "$work/linux.dat"
sha256sum "$work/linux.dat"
as --32 src/data/lessons/addition.s -o "$work/sum.o"
objdump -d -Mintel "$work/sum.o"
```

Local checks used GCC 15.2 and GNU Binutils 2.46, including as in both x86 modes, objcopy, objdump and strings. All seven .text sections matched the independent object bytes with cmp. The compiler produced objects only. Section bytes, offsets, direct destinations and line mappings were compared with the decoder. The static examples never run. A second compile at -O3 with fixed-input wrappers produced constants 7 for score(3), 2 for classify(8) and 1 for classify(7). The count(3) wrapper passed 6 to plus_three, whose LEA adds 3. These checks used objdump on the object, without linking or executing it. A digest checks continuity and cannot authenticate provenance.

## Reading a lesson

Seven PE and ELF entries support **Guided Mode**. Select a source line or instruction to see the associated encoding and explanation. Debug information can assign several instructions to one line, including a closing brace. Lines without an independent mapping remain inactive. Only the complete compiled loop has pseudocode. Each first answer earns one point if correct. Hints have two levels and do not change the score. **Try again** clears the attempt.

The decoder retains at most 1,024 instructions per sweep and renders 32 rows per page. **Next window** starts a fresh worker at the next byte after a clean stop. A malformed tail stops the sweep. **Back** reopens the prior start. **Inspect as instructions** in Hex Explorer explicitly chooses a new boundary. See [known limitations](../KNOWN_LIMITATIONS.md).
