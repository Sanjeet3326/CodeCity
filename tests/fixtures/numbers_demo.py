def triangular(n):
    if n < 0:
        raise ValueError("Expected a nonnegative integer")
    return n * (n+1) // 2
