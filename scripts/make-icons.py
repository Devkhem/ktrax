"""Draw the Ktrack home-screen icons. No third-party assets."""

from PIL import Image, ImageDraw


NIGHT = (27, 20, 14)
AMBER = (240, 162, 2)
CREAM = (255, 246, 228)
BLACK = (12, 10, 8)


def stripes(draw: ImageDraw.ImageDraw, width: int, top: int, bottom: int) -> None:
    draw.rectangle([0, top, width, bottom], fill=AMBER)
    span = bottom - top
    stripe = max(8, width // 18)
    step = stripe * 2
    for start in range(-width, width * 2, step):
        draw.polygon(
            [
                (start, bottom),
                (start + stripe, bottom),
                (start + stripe - span, top),
                (start - span, top),
            ],
            fill=NIGHT,
        )


def truck(draw: ImageDraw.ImageDraw, size: int, cx: float, cy: float, scale: float) -> None:
    def x(value: float) -> float:
        return cx + value * scale

    def y(value: float) -> float:
        return cy + value * scale

    def wheel(wx: float) -> None:
        radius = 0.075 * scale
        draw.ellipse([wx - radius, y(0.18) - radius, wx + radius, y(0.18) + radius], fill=BLACK)
        inner = radius * 0.42
        draw.ellipse([wx - inner, y(0.18) - inner, wx + inner, y(0.18) + inner], fill=AMBER)

    draw.rounded_rectangle([x(-0.34), y(-0.16), x(0.02), y(0.16)], radius=0.04 * scale, fill=CREAM)
    draw.rounded_rectangle([x(-0.26), y(-0.11), x(-0.05), y(0.0)], radius=0.02 * scale, fill=NIGHT)
    draw.rounded_rectangle([x(0.0), y(-0.02), x(0.42), y(0.16)], radius=0.02 * scale, fill=AMBER)
    draw.rectangle([x(-0.02), y(0.04), x(0.06), y(0.13)], fill=(196, 125, 0))
    wheel(x(-0.2))
    wheel(x(0.28))
    beacon = 0.045 * scale
    draw.ellipse([x(-0.16) - beacon, y(-0.28) - beacon, x(-0.16) + beacon, y(-0.28) + beacon], fill=AMBER)


def render(size: int, maskable: bool) -> Image.Image:
    image = Image.new("RGB", (size, size), NIGHT)
    draw = ImageDraw.Draw(image)
    if maskable:
        stripes(draw, size, int(size * 0.78), int(size * 0.9))
        truck(draw, size, size * 0.5, size * 0.46, size * 0.92)
    else:
        stripes(draw, size, int(size * 0.84), size)
        truck(draw, size, size * 0.5, size * 0.42, size * 1.05)
    return image


def main() -> None:
    render(192, False).save("public/icons/icon-192.png", optimize=True)
    render(512, False).save("public/icons/icon-512.png", optimize=True)
    render(512, True).save("public/icons/icon-maskable-512.png", optimize=True)


if __name__ == "__main__":
    main()
