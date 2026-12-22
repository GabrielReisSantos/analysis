.intel_syntax noprefix
.text
sum:
    mov eax, 2
    add eax, 3
    cmp eax, 5
    jne done
    xor ecx, ecx
done:
    ret
