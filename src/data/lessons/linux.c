static __attribute__((noinline)) unsigned twice(unsigned x) {
    return x + x;
}
unsigned score(unsigned n) {
    return twice(n) + 1;
}
