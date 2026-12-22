# Educational pseudocode research

Reviewed 2026-12-22. No additional runtime or decompiler was installed.

## Browser-local options

| Project | Licensing and builds | Browser assessment |
| --- | --- | --- |
| [Ghidra](https://github.com/NationalSecurityAgency/ghidra) | Apache-2.0 with additional component notices. The official build uses a JDK, Gradle and native tools. The [decompiler](https://github.com/NationalSecurityAgency/ghidra/tree/master/Ghidra/Features/Decompiler/src/decompile/cpp) includes C++ components. | A port would need a maintained browser ABI, architecture descriptions and replacement of host interfaces. The native application is unsuitable for embedding directly. |
| [angr](https://github.com/angr/angr) and its [decompiler](https://docs.angr.io/en/latest/analyses/decompiler.html) | BSD-2-Clause project with a Python environment and separately licensed dependencies. | Lifting, analysis and structuring are useful architecture references. A client-side distribution would have to package the interpreter and native dependencies, bound analysis time and disable host access. No validated browser build was established. |
| [RetDec](https://github.com/avast/retdec) | LLVM-based C++ and CMake project. Review MIT, PeLib and third-party terms independently. Upstream describes limited maintenance. | A new WebAssembly port adds a large compiler stack and ongoing parser security obligations. Avoid adopting it for the present scope. |

These are integration assessments. No port was benchmarked. Before any adoption, obtain explicit dependency approval, verify redistributable notices and pinned sources, review generated imports and memory limits, handle cancellation and test malformed inputs under the worker policy. Never use a cloud fallback.

## What is actually reconstructed

The teaching prototype recognizes one complete, original static ELF record with no loadable segments. The application compares every byte, all 16 instruction boundaries and mnemonics, preferred addresses and the four direct transfer targets against the reviewed exercise. Only then does it associate decoded rows with ten teaching statements. The embedded constants come from the verified instruction bytes. Names and formatting are selected for explanation. Selecting a statement highlights its supporting instructions. Selecting an instruction chooses a corresponding statement. Where multiple lines share an instruction, one reading is shown at a time.

The first four bytes implement the helper. The loop routine starts at section offset 4. Under the exercise’s x86-64 System V calling convention, EDI carries an unsigned 32-bit argument and EAX carries the result. The zero-input shortcut, decrement and backward JNE support a counted loop. JBE skips the direct call when the unsigned sum is at most five. Arithmetic wraps modulo 2³². A return instruction can serve multiple paths.

The implementation does not translate arbitrary uploaded programs. It has no general type, pointer, alias, exception, stack-variable, indirect-call or source recovery engine. Compiler changes and even one edited byte suppress the result. The exact record gate is a scope restriction, not a way to authenticate a file.

## Independent reference

The original source below was compiled only to an object on Linux x86-64 with GCC 15.2.0. No object was run. Save the example as `count.c` for local verification.

```c
static __attribute__((noinline)) unsigned plus_three(unsigned value) {
    return value + 3;
}

unsigned count(unsigned n) {
    unsigned total = 0;
    while (n != 0) {
        total += n;
        --n;
    }
    if (total > 5)
        total = plus_three(total);
    return total;
}
```

```sh
gcc -c -O1 -fno-if-conversion -fno-reorder-blocks -fcf-protection=none -fno-asynchronous-unwind-tables count.c -o count.o
objdump -dr -Mintel count.o
objcopy -O binary --only-section=.text count.o count.dat
sha256sum count.dat
```

GNU objdump showed transfer pairs 6 → 36, 21 → 16, 26 → 38 and 30 → 0 in decimal section offsets. The 39-byte section has SHA-256 `3d4928c81f888638a10dd6aaecdc3cb6f0898d32252199408e93665d05a5fe43`. The [reference tests](../tests/unit/pseudocode.test.ts) check the digest, address mapping, exact instruction coverage, mutation rejection and incomplete inputs.
