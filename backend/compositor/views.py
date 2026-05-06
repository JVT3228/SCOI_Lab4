import base64
import io
from PIL import Image
import numpy as np
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .blend import blend_layer
from .binarize import (to_grayscale, Gavr, Osu, Niblack, Sauvola, Happy_Wolf, Bradley_Roth)
import time


@api_view(['POST'])
def composite(request):
    start = time.time()
    try:
        data = request.data
        layers = data.get('layers', [])
        if not layers:
            return Response({'image': ''})

        max_w, max_h = 0, 0
        imgs = []

        for layer in layers:
            img_data = layer['image']
            if ',' in img_data:
                img_data = img_data.split(',')[1]
            img_bytes = base64.b64decode(img_data)
            img = Image.open(io.BytesIO(img_bytes)).convert('RGBA')
            w, h = img.size
            off_x = layer.get('offsetX')
            off_y = layer.get('offsetY')
            max_w = max(max_w, w)
            max_h = max(max_h, h)
            stretch = layer.get('stretch', False)
            channels = layer.get('channels', {'r': True, 'g': True, 'b': True})
            imgs.append((img, layer['opacity'], layer['blendMode'], off_x, off_y, stretch, channels))

        if max_w == 0 or max_h == 0:
            return Response({'image': ''})

        result = Image.new('RGBA', (max_w, max_h), (0, 0, 0, 0))

        processed_imgs = []
        for img, opacity, mode, off_x, off_y, stretch, channels in imgs:
            if stretch and (img.width < max_w or img.height < max_h):
                img = img.resize((max_w, max_h), Image.Resampling.LANCZOS)
                off_x, off_y = 0, 0
            processed_imgs.append((img, opacity, mode, off_x, off_y, channels))

        for img, opacity, mode, off_x, off_y, channels in processed_imgs:
            result = blend_layer(result, img, mode, opacity, off_x, off_y, channels)

        buffered = io.BytesIO()
        result.save(buffered, format='PNG')
        img_base64 = base64.b64encode(buffered.getvalue()).decode()
        return Response({'image': f'data:image/png;base64,{img_base64}'})

    except Exception as e:
        print("Error in composite:", e)
        return Response({'error': str(e)}, status=500)
    
    print(f"Composite time: {time.time()-start:.2f}s")


@api_view(['POST'])
def apply_gradation(request):
    try:
        image_b64 = request.data['image']
        lut = request.data['lut']                    

        if not image_b64 or not lut:
            return Response({'error': 'Нет изображения или LUT'}, status=400)

        img_data = image_b64.split(',')[1]
        img = Image.open(io.BytesIO(base64.b64decode(img_data))).convert('RGB')
        arr = np.array(img, dtype=np.uint8)

        lut_np = np.array(lut, dtype=np.uint8)
        for c in range(3):
            arr[..., c] = lut_np[arr[..., c]]

        buffered = io.BytesIO()
        Image.fromarray(arr).save(buffered, format='PNG')
        new_b64 = base64.b64encode(buffered.getvalue()).decode()

        return Response({'image': f'data:image/png;base64,{new_b64}'})
    except Exception as e:
        return Response({'error': str(e)}, status=500)
    

@api_view(['POST'])
def get_histogram(request):
    try:
        image_b64 = request.data.get('image')
        if not image_b64:
            return Response({'histogram': ''})

        img_data = image_b64.split(',')[1]
        img = Image.open(io.BytesIO(base64.b64decode(img_data))).convert('RGB')
        arr = np.array(img, dtype=np.uint8)

        gray = np.dot(arr[..., :3], [0.299, 0.587, 0.114]).astype(np.uint8)
        hist, _ = np.histogram(gray, bins=256, range=(0, 255))

        H = 120
        hist_img = np.zeros((H, 256, 3), dtype=np.uint8) + 30
        max_val = hist.max() or 1
        for i in range(256):
            bar_h = int((hist[i] / max_val) * (H - 5))
            hist_img[H - bar_h:, i, :] = [255, 140, 0]

        hist_img[::20, :, :] = [80, 80, 80]
        hist_img[:, ::32, :] = [80, 80, 80]

        buffered = io.BytesIO()
        Image.fromarray(hist_img).save(buffered, format='PNG')
        hist_b64 = base64.b64encode(buffered.getvalue()).decode()

        return Response({'histogram': f'data:image/png;base64,{hist_b64}'})
    except Exception as e:
        return Response({'error': str(e)}, status=500)
    


@api_view(['POST'])
def apply_binarization(request):
    try:
        image_b64 = request.data['image']
        method = request.data['method']          
        params = request.data.get('params', {})

        img_data = image_b64.split(',')[1]
        img = Image.open(io.BytesIO(base64.b64decode(img_data))).convert('RGB')
        I = to_grayscale(img)

        if method == "Gavr":
            B = Gavr(I)
        elif method == "Osu":
            B, _ = Osu(I)
        elif method == "Niblack":
            B = Niblack(I, int(params.get('a', 15)), float(params.get('k', -0.2)))
        elif method == "Sauvola":
            B = Sauvola(I, int(params.get('a', 15)), float(params.get('k', 0.5)))
        elif method == "Happy_Wolf":
            B = Happy_Wolf(I, int(params.get('a', 15)), float(params.get('alpha', 0.5)))
        elif method == "Bradley_Roth":
            B = Bradley_Roth(I, int(params.get('a', 15)), float(params.get('k', 0.15)))
        else:
            return Response({'error': 'Неизвестный метод'}, status=400)

        buffered = io.BytesIO()
        Image.fromarray(B).save(buffered, format='PNG')
        new_b64 = base64.b64encode(buffered.getvalue()).decode()

        return Response({'image': f'data:image/png;base64,{new_b64}'})

    except Exception as e:
        return Response({'error': str(e)}, status=500)
    

def gaussian_kernel(height: int = 13, width: int = 13, sigma: float = 3.0) -> np.ndarray:
    if height % 2 == 0:
        height += 1
    if width % 2 == 0:
        width += 1

    rh = (height - 1) // 2
    rw = (width - 1) // 2

    y = np.arange(-rh, rh + 1, dtype=np.float64)
    x = np.arange(-rw, rw + 1, dtype=np.float64)
    
    yy, xx = np.meshgrid(y, x, indexing='ij')

    kernel = np.exp(-(xx**2 + yy**2) / (2.0 * sigma**2))
    kernel /= (2.0 * np.pi * sigma**2)
    kernel /= kernel.sum()
    return kernel.astype(np.float32)


def quickselect(arr, k):
    arr = arr.copy()
    left, right = 0, len(arr) - 1
    while True:
        pivot_idx = np.random.randint(left, right + 1)
        pivot_idx = partition(arr, left, right, pivot_idx)
        if k == pivot_idx:
            return arr[k]
        elif k < pivot_idx:
            right = pivot_idx - 1
        else:
            left = pivot_idx + 1


def partition(arr, left, right, pivot_idx):
    pivot = arr[pivot_idx]
    arr[pivot_idx], arr[right] = arr[right], arr[pivot_idx]
    store_idx = left
    for i in range(left, right):
        if arr[i] < pivot:
            arr[store_idx], arr[i] = arr[i], arr[store_idx]
            store_idx += 1
    arr[right], arr[store_idx] = arr[store_idx], arr[right]
    return store_idx


def apply_linear_filter(img_arr: np.ndarray, kernel: np.ndarray) -> np.ndarray:
    h, w = img_arr.shape[:2]
    kh, kw = kernel.shape
    pad_h = kh // 2
    pad_w = kw // 2
    
    padded = np.pad(img_arr, ((pad_h, pad_h), (pad_w, pad_w), (0, 0)), mode='reflect')
    result = np.zeros_like(img_arr, dtype=np.float32)

    for c in range(3):
        for y in range(h):
            for x in range(w):
                window = padded[y:y + kh, x:x + kw, c]
                conv_val = np.sum(window * kernel)
                result[y, x, c] = conv_val

    return np.clip(result, 0, 255).astype(np.uint8)


def apply_median_filter(img_arr: np.ndarray, window_h: int = 5, window_w: int = 5):
    if window_h % 2 == 0: window_h += 1
    if window_w % 2 == 0: window_w += 1
    h, w = img_arr.shape[:2]
    pad_h, pad_w = window_h // 2, window_w // 2
    padded = np.pad(img_arr, ((pad_h, pad_h), (pad_w, pad_w), (0, 0)), mode='reflect')
    result = np.zeros_like(img_arr, dtype=np.uint8)
    k = (window_h * window_w) // 2

    for y in range(h):
        for x in range(w):
            for c in range(3):
                window = padded[y:y+window_h, x:x+window_w, c].ravel()
                result[y, x, c] = quickselect(window, k)
    return result


@api_view(['POST'])
def apply_filter(request):
    try:
        image_b64 = request.data['image']
        filter_type = request.data['filter_type']
        params = request.data.get('params', {})

        img_data = image_b64.split(',')[1]
        img = Image.open(io.BytesIO(base64.b64decode(img_data))).convert('RGB')
        arr = np.array(img, dtype=np.uint8)

        start = time.time()

        if filter_type == 'linear':
            height = int(params.get('height', 13))
            width = int(params.get('width', 13))
            sigma = float(params.get('sigma', 3.0))
            kernel = gaussian_kernel(height, width, sigma)
            filtered = apply_linear_filter(arr, kernel)
        elif filter_type == 'median':
            height = int(params.get('height', 5))
            width = int(params.get('width', 5))
            filtered = apply_median_filter(arr, height, width)
        else:
            return Response({'error': 'Неизвестный тип фильтра'}, status=400)

        print(f"✅ {filter_type.upper()} фильтр {height}×{width} — {time.time()-start:.3f} сек")

        buffered = io.BytesIO()
        Image.fromarray(filtered).save(buffered, format='PNG')
        new_b64 = base64.b64encode(buffered.getvalue()).decode()

        return Response({
            'image': f'data:image/png;base64,{new_b64}',
            'kernel_size': f"{height}×{width}"
        })

    except Exception as e:
        import traceback
        print("❌ Грёбанная ошибка в apply_filter:")
        print(traceback.format_exc())
        return Response({'error': str(e)}, status=500)