.intel_syntax noprefix
.text
start:
    call sum
    ret
sum:
    mov eax, 2
    add eax, 3
    ret
    nop
