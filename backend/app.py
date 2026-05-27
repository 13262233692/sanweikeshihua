import os
import json
import time
from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from Pipeline import DataPipeline

app = Flask(__name__)
CORS(app)

DATA_DIR = os.path.join(os.path.dirname(__file__), 'data')
os.makedirs(DATA_DIR, exist_ok=True)


def get_pipeline_params(args):
    params = {
        'enable_outlier_detection': args.get('outlier_detection', 'true').lower() == 'true',
        'window_size': int(args.get('window_size', 10)),
        'z_threshold': float(args.get('z_threshold', 3.0)),
    }
    return params


@app.route('/api/files', methods=['GET'])
def list_files():
    try:
        files = [f for f in os.listdir(DATA_DIR) if f.endswith('.dat')]
        return jsonify({'files': files})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/metadata', methods=['GET'])
def get_metadata():
    filename = request.args.get('file')
    if not filename:
        return jsonify({'error': 'Filename parameter is required'}), 400

    filepath = os.path.join(DATA_DIR, filename)
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found'}), 404

    try:
        params = get_pipeline_params(request.args)
        pipeline = DataPipeline(filepath, **params)
        metadata = pipeline.get_metadata()
        return jsonify(metadata)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/stream', methods=['GET'])
def stream_data():
    filename = request.args.get('file')
    speed = request.args.get('speed', default='1.0', type=float)

    if not filename:
        return jsonify({'error': 'Filename parameter is required'}), 400

    filepath = os.path.join(DATA_DIR, filename)
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found'}), 404

    try:
        params = get_pipeline_params(request.args)
        pipeline = DataPipeline(filepath, **params)
        data_gen = pipeline.get_data_generator()

        def generate():
            for data_point in data_gen:
                yield json.dumps(data_point) + '\n'
                if speed > 0:
                    time.sleep(0.05 / speed)

        return Response(
            generate(),
            mimetype='application/x-ndjson',
            headers={
                'Cache-Control': 'no-cache',
                'X-Accel-Buffering': 'no',
                'Content-Encoding': 'none'
            }
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/data/all', methods=['GET'])
def get_all_data():
    filename = request.args.get('file')
    if not filename:
        return jsonify({'error': 'Filename parameter is required'}), 400

    filepath = os.path.join(DATA_DIR, filename)
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found'}), 404

    try:
        params = get_pipeline_params(request.args)
        pipeline = DataPipeline(filepath, **params)
        pipeline.clean_data()
        data = list(pipeline.get_data_generator())
        return jsonify({'data': data, 'metadata': pipeline.get_metadata()})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/outlier-stats', methods=['GET'])
def get_outlier_stats():
    filename = request.args.get('file')
    if not filename:
        return jsonify({'error': 'Filename parameter is required'}), 400

    filepath = os.path.join(DATA_DIR, filename)
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found'}), 404

    try:
        params = get_pipeline_params(request.args)
        pipeline = DataPipeline(filepath, **params)
        pipeline.clean_data()
        list(pipeline.get_data_generator())

        return jsonify({
            'outlier_stats': pipeline.outlier_stats,
            'metadata': pipeline.get_metadata()
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/config', methods=['GET'])
def get_config():
    return jsonify({
        'default_outlier_detection': True,
        'default_window_size': 10,
        'default_z_threshold': 3.0,
        'available_params': [
            {'name': 'outlier_detection', 'type': 'boolean', 'default': True},
            {'name': 'window_size', 'type': 'int', 'default': 10, 'min': 5, 'max': 50},
            {'name': 'z_threshold', 'type': 'float', 'default': 3.0, 'min': 1.5, 'max': 5.0}
        ]
    })


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'data_dir': DATA_DIR})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True, threaded=True)
