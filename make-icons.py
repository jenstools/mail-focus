"""Draws the icons: two panes, the left one (the list) faded out."""
import struct, zlib, os

def png(size):
    s = 4  # supersample
    n = size * s
    px = [[(0, 0, 0, 0)] * n for _ in range(n)]
    def rrect(x0, y0, x1, y1, r, col):
        for y in range(int(y0), int(y1)):
            for x in range(int(x0), int(x1)):
                cx = min(max(x, x0 + r), x1 - r - 1)
                cy = min(max(y, y0 + r), y1 - r - 1)
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    px[y][x] = col
    u = n / 16
    rrect(0, 0, n, n, 3.5 * u, (26, 115, 232, 255))
    rrect(2.5 * u, 3.5 * u, 5.5 * u, 12.5 * u, 0.8 * u, (255, 255, 255, 90))
    rrect(6.7 * u, 3.5 * u, 13.5 * u, 12.5 * u, 0.8 * u, (255, 255, 255, 255))
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            acc = [0, 0, 0, 0]
            for dy in range(s):
                for dx in range(s):
                    r, g, b, a = px[y * s + dy][x * s + dx]
                    acc[0] += r * a; acc[1] += g * a; acc[2] += b * a; acc[3] += a
            a = acc[3]
            row += bytes([acc[0] // a if a else 0, acc[1] // a if a else 0, acc[2] // a if a else 0, a // (s * s)])
        rows.append(bytes(row))
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b''))

here = os.path.dirname(os.path.abspath(__file__))
for size in (16, 32, 48, 128):
    with open(os.path.join(here, 'icons', f'icon-{size}.png'), 'wb') as f:
        f.write(png(size))
