# PE/ELF metadata increment · 1.6.2

This Stage 1d increment extends the existing parsers, shared adapters and source-linked inspector. It adds declarations, not execution or a malware verdict. The broader format roadmap is unfinished.

## PE thread-local storage

PE Inspector → Directories shows TLS template bounds, index/callback addresses, zero fill, characteristics and at most 128 callback entries. The addresses are preferred virtual addresses: subtract the declared image base using BigInt, validate a 32-bit RVA, then require a unique file mapping. Each callback retains its pointer's source bytes and a separately validated target. A callback array spanning discontiguous file mappings has no fabricated combined byte span. Invalid, unterminated and limited tables report their actual coverage. No callback or template is executed, allocated or installed.

## ELF declarations

Headers retain the OS ABI/version bytes and a bounded inert PT_INTERP string. Programs label GNU stack, RELRO, exception-frame and property segments. Stack permissions are a declaration; they do not prove runtime NX. A RELRO segment does not establish full RELRO or dynamic binding policy. Existing wide addresses, both byte orders, section mapping and symbol behavior remain intact. Interpreter paths are never followed.

## Reference and limits

The original runtime-free fixture tests/fixtures/metadata-reference.c was compiled for metadata inspection only, never executed. GCC 15.2.0 and GNU readelf 2.46 produced the checked-in ELF and independent metadata-reference.readelf.txt. The ELF is mode 0644, SHA-256 52e994f8edc5ade7ecc8da10a4fa46c77e27cf8becf17eb1f27e7e2003924aec. No application runtime dependency was added.

```sh
gcc -O0 -fPIE -nostdlib -nostartfiles -pie -Wl,-e,_start -Wl,--build-id=none -Wl,-z,noexecstack,-z,relro,-z,now -Wl,--dynamic-linker=/lib64/ld-linux-x86-64.so.2 reference.c -o reference.elf
readelf -h -l -W reference.elf
```

Synthetic PE32/PE32+ tests cover pointer width, unsafe addresses, truncated directories, unterminated/capped arrays, independent source/target positions and discontiguous mappings. Browser checks use the real production worker and verify original Hex navigation, inert paths, requests and CSP. All 600 local checks and three edition guards passed; final desktop/mobile captures and source navigation were verified. See TESTING.md/PROGRESS.md for the exact totals and preserved checkpoint.

Delay imports, resource trees/extraction, relocation/debug/managed details, overlays and richer ELF dynamic/security properties remain later submilestones. Existing case/1 and PDF coordinate limits are unchanged. Interpret against Microsoft's [PE format specification](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format#the-tls-directory) and the [GNU Binutils/readelf documentation](https://sourceware.org/binutils/docs/binutils.html#readelf); independent tool output is corroboration, not loader acceptance or runtime evidence.
