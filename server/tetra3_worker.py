"""Offline solver protocol: image bytes on stdin, one JSON result on stdout."""
import contextlib
import io
import json
import math
import sys


def plain(value):
    if hasattr(value, 'tolist'):
        return plain(value.tolist())
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value]
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


def run():
    import tetra3
    from PIL import Image, ImageOps
    solver = tetra3.Tetra3()
    props = plain(solver.database_properties)
    database = {k: props.get(k) for k in ('min_fov', 'max_fov', 'star_catalog', 'star_max_magnitude', 'epoch_equinox', 'epoch_proper_motion')}
    if '--check' in sys.argv:
        return {'available': True, 'provider': 'tetra3', 'database': database}
    data = sys.stdin.buffer.read(12 * 1024 * 1024 + 1)
    if len(data) > 12 * 1024 * 1024:
        raise ValueError('image_size')
    Image.MAX_IMAGE_PIXELS = 16_000_000
    with Image.open(io.BytesIO(data)) as source:
        if source.format not in ('JPEG', 'PNG') or source.width * source.height > 16_000_000:
            raise ValueError('image_format')
        image = ImageOps.exif_transpose(source).convert('L')
        image.thumbnail((2048, 2048))
    # Keep the processed image dimensions with pixel coordinates for future star matching.
    solution = solver.solve_from_image(image, solve_timeout=15000, return_matches=True,
                                       distortion=[-0.15, 0.1], max_returned=60)
    if solution.get('RA') is None:
        return {'status': 'failure', 'provider': 'tetra3', 'message': '本地未找到可靠匹配。请检查星点清晰度与视野范围；默认数据库主要适用于10°–30°视野。', 'result': None}
    result = {'schemaVersion': 1, 'provider': 'tetra3', 'database': database,
              'calibration': {'ra': solution['RA'], 'dec': solution['Dec'],
                              'horizontalFov': solution['FOV'], 'roll': solution['Roll']},
              'image': {'width': image.width, 'height': image.height,
                        'coordinates': 'y,x; top-left pixel center is (0.5,0.5); after EXIF correction and resize'},
              'matches': {'catalog': database['star_catalog'],
                          'catalogIds': solution.get('matched_catID'),
                          'starsRaDecMagnitude': solution.get('matched_stars'),
                          'centroidsYX': solution.get('matched_centroids')},
              'diagnostics': {k: solution.get(k) for k in ('Matches', 'Prob', 'RMSE', 'T_solve', 'T_extract', 'distortion')},
              'objectsInField': [], 'links': {},
              'association': {'status': 'not_started', 'note': '保留真实匹配星点和原始目录编号，尚未关联中国星官；不将非HIP编号当作HIP。'}}
    return {'status': 'success', 'provider': 'tetra3', 'message': '本地解析成功，照片未发送到外部网站。', 'result': result}


if __name__ == '__main__':
    try:
        with contextlib.redirect_stdout(sys.stderr):
            result = run()
    except ImportError:
        result = {'status': 'error', 'available': False, 'message': '本地解析依赖尚未安装，请运行 python tools/setup-tetra3.py。'}
    except Exception as error:
        # Do not echo paths, environment variables or arbitrary library errors into the UI.
        print(type(error).__name__, file=sys.stderr)
        result = {'status': 'error', 'available': False, 'message': '本地解析器无法读取图片或数据库，请检查安装及图片格式。'}
    print(json.dumps(plain(result), ensure_ascii=True, allow_nan=False))
