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
