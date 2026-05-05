import sys
import numpy as np
from PIL import Image

def to_grayscale(img: Image.Image) -> np.ndarray:
    arr = np.array(img.convert('RGB'), dtype=np.float32)
    gray = (0.2125 * arr[..., 0] + 0.7154 * arr[..., 1] + 0.0721 * arr[..., 2])
    return np.clip(gray, 0, 255).astype(np.uint8)

def save_binarized(arr: np.ndarray, filename: str):
    Image.fromarray(arr).save(filename)



def Gavr(I: np.ndarray) -> np.ndarray:
    t = np.mean(I)
    B = np.where(I <= t, 0, 255).astype(np.uint8)
    return B

def Osu(I: np.ndarray) -> tuple[np.ndarray, int]:
    hist, _ = np.histogram(I.ravel(), bins=256, range=(0, 256))
    n = I.size
    p = hist / n
    mu = np.cumsum(np.arange(256) * p)
    omega = np.cumsum(p)

    omega1 = omega
    mu1 = mu / (omega1 + 1e-10)
    omega2 = 1 - omega1
    mu2 = (mu[-1] - mu) / (omega2 + 1e-10)

    sigma_b = omega1 * omega2 * (mu1 - mu2) ** 2
    t = int(np.argmax(sigma_b))
    B = np.where(I <= t, 0, 255).astype(np.uint8)
    return B, t



def local_mean_std(I: np.ndarray, a: int) -> tuple[np.ndarray, np.ndarray]:
    h, w = I.shape
    pad = a // 2
    M = np.zeros((h, w), dtype=np.float32)
    D = np.zeros((h, w), dtype=np.float32)

    for y in range(h):
        for x in range(w):
            y1 = max(0, y - pad)
            y2 = min(h - 1, y + pad)
            x1 = max(0, x - pad)
            x2 = min(w - 1, x + pad)

            window = I[y1:y2 + 1, x1:x2 + 1].astype(np.float32)
            M[y, x] = np.mean(window)
            D[y, x] = np.mean(window ** 2) - M[y, x] ** 2

    sigma = np.sqrt(np.maximum(D, 0))
    return M, sigma


def Niblack(I: np.ndarray, a: int = 15, k: float = -0.2) -> np.ndarray:
    M, sigma = local_mean_std(I, a)
    t = M + k * sigma
    return np.where(I <= t, 0, 255).astype(np.uint8)


def Sauvola(I: np.ndarray, a: int = 15, k: float = 0.5, R: int = 128) -> np.ndarray:
    M, sigma = local_mean_std(I, a)
    t = M * (1 + k * (sigma / R - 1))
    return np.where(I <= t, 0, 255).astype(np.uint8)


def Happy_Wolf(I: np.ndarray, a: int = 15, alpha: float = 0.5) -> np.ndarray:
    m = float(np.min(I))
    M, sigma = local_mean_std(I, a)
    R = float(np.max(sigma)) if np.max(sigma) > 0 else 1.0

    t = (1 - alpha) * M + alpha * m + alpha * (sigma / R) * (M - m)
    return np.where(I <= t, 0, 255).astype(np.uint8)


def integral_image(I: np.ndarray) -> np.ndarray:
    h, w = I.shape
    S = np.zeros((h + 1, w + 1), dtype=np.int64)
    for y in range(1, h + 1):
        for x in range(1, w + 1):
            S[y, x] = I[y - 1, x - 1] + S[y - 1, x] + S[y, x - 1] - S[y - 1, x - 1]
    return S


def Bradley_Roth(I: np.ndarray, a: int = 15, k: float = 0.15) -> np.ndarray:
    h, w = I.shape
    S = integral_image(I)
    B = np.zeros((h, w), dtype=np.uint8)
    pad = a // 2

    for y in range(h):
        for x in range(w):
            y1 = max(0, y - pad)
            y2 = min(h - 1, y + pad)
            x1 = max(0, x - pad)
            x2 = min(w - 1, x + pad)

            C = (y2 - y1 + 1) * (x2 - x1 + 1)
            sum_win = (S[y2 + 1, x2 + 1] - S[y1, x2 + 1] -
                       S[y2 + 1, x1] + S[y1, x1])

            if I[y, x] * C < sum_win * (1 - k):
                B[y, x] = 0
            else:
                B[y, x] = 255
    return B




if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Использование: python binarize.py <изображение>")
        sys.exit(1)

    path = sys.argv[1]
    img = Image.open(path)
    I = to_grayscale(img)

    print(f"Изображение {path} загружено: {I.shape}")

    B_gav = Gavr(I)
    save_binarized(B_gav, "1_Gavr.png")

    B_Osu, t_Osu = Osu(I)
    save_binarized(B_Osu, "2_Osu.png")
    print(f"   Порог Отсу = {t_Osu}")

    a = 15
    B_lack = Niblack(I, a, k=-0.2)
    save_binarized(B_lack, "3_Niblack.png")

    B_salo = Sauvola(I, a, k=0.5)
    save_binarized(B_salo, "4_Sauvola.png")

    B_Happy_Wolf = Happy_Wolf(I, a, alpha=0.5)
    save_binarized(B_Happy_Wolf, "5_Happy_Wolf.png")

    B_bread = Bradley_Roth(I, a, k=0.15)
    save_binarized(B_bread, "6_Bradley_Roth.png")

    print("Готово! Сохранены файлы:")
    print("1_Gavr.png, 2_Osu.png, 3_Niblack.png, 4_Sauvola.png, 5_Happy_Wolf.png, 6_Bradley_Roth.png")