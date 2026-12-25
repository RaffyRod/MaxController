from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "android" / "app" / "src" / "main" / "res"

BG = (28, 25, 23, 255)
REMOTE = (245, 241, 234, 255)
ORANGE = (196, 92, 38, 255)
INK = (28, 25, 23, 255)

LAUNCHER = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
FOREGROUND = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}
SPLASH = {
    RES / "drawable" / "splash.png": (480, 320),
    RES / "drawable-land-mdpi" / "splash.png": (480, 320),
    RES / "drawable-land-hdpi" / "splash.png": (800, 480),
    RES / "drawable-land-xhdpi" / "splash.png": (1280, 720),
    RES / "drawable-land-xxhdpi" / "splash.png": (1600, 960),
    RES / "drawable-land-xxxhdpi" / "splash.png": (1920, 1280),
    RES / "drawable-port-mdpi" / "splash.png": (320, 480),
    RES / "drawable-port-hdpi" / "splash.png": (480, 800),
    RES / "drawable-port-xhdpi" / "splash.png": (720, 1280),
    RES / "drawable-port-xxhdpi" / "splash.png": (960, 1600),
    RES / "drawable-port-xxxhdpi" / "splash.png": (1280, 1920),
}


def draw_remote(draw, cx, cy, height):
    width = height * (20 / 52)
    left = cx - width / 2
    top = cy - height / 2
    radius = width * 0.5
    draw.rounded_rectangle((left, top, left + width, top + height), radius=radius, fill=REMOTE)

    power_r = height * (6 / 52)
    power_y = top + height * (14 / 52)
    draw.ellipse((cx - power_r, power_y - power_r, cx + power_r, power_y + power_r), fill=ORANGE)

    dot = height * (2.2 / 52)
    pad_y = top + height * (32 / 52)
    gap = height * (5 / 52)
    for dx, dy in ((0, -gap), (0, gap), (-gap, 0), (gap, 0)):
        x = cx + dx
        y = pad_y + dy
        draw.ellipse((x - dot, y - dot, x + dot, y + dot), fill=INK)


def make_foreground(size):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw_remote(ImageDraw.Draw(image), size / 2, size / 2, size * 0.62)
    return image


def make_launcher(size, round_icon=False):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if round_icon:
        draw.ellipse((0, 0, size - 1, size - 1), fill=BG)
    else:
        draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=size * 0.22, fill=BG)
    draw_remote(draw, size / 2, size / 2, size * 0.70)
    return image


def make_splash(size):
    width, height = size
    image = Image.new("RGB", size, BG[:3])
    icon = make_launcher(min(width, height) // 3)
    x = (width - icon.width) // 2
    y = (height - icon.height) // 2
    image.paste(icon, (x, y), icon)
    return image


def main():
    for folder, size in LAUNCHER.items():
        target = RES / folder
        make_launcher(size).save(target / "ic_launcher.png")
        make_launcher(size, round_icon=True).save(target / "ic_launcher_round.png")
    for folder, size in FOREGROUND.items():
        make_foreground(size).save(RES / folder / "ic_launcher_foreground.png")
    for path, size in SPLASH.items():
        make_splash(size).save(path)
    web = ROOT / "app" / "favicon.png"
    make_launcher(192).save(web)
    print("iconos listos")


if __name__ == "__main__":
    main()
