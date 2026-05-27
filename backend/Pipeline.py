import re
import math
import numpy as np
import pandas as pd
from collections import deque
from typing import Generator, Dict, Any, Optional, List, Tuple


class OutlierDetector:
    def __init__(self, window_size: int = 10, z_threshold: float = 3.0, mad_threshold: float = 3.5):
        self.window_size = window_size
        self.z_threshold = z_threshold
        self.mad_threshold = mad_threshold
        self.window = deque(maxlen=window_size)
        self.filtered_count = 0
        self.total_count = 0

    def reset(self):
        self.window.clear()
        self.filtered_count = 0
        self.total_count = 0

    def calculate_declination(self, lat: float, lon: float, paleolat: float, paleolon: float) -> float:
        lat_rad = math.radians(lat)
        paleolat_rad = math.radians(paleolat)
        delta_lon = math.radians(paleolon - lon)

        x = math.sin(delta_lon)
        y = math.cos(lat_rad) * math.tan(paleolat_rad) - math.sin(lat_rad) * math.cos(delta_lon)

        declination = math.degrees(math.atan2(x, y))
        return declination

    def calculate_inclination(self, paleolat: float) -> float:
        paleolat_rad = math.radians(paleolat)
        inclination = math.degrees(math.atan(2 * math.tan(paleolat_rad)))
        return inclination

    def calculate_pole_angle(self, lat: float, lon: float, paleolat: float, paleolon: float) -> float:
        lat_rad = math.radians(lat)
        paleolat_rad = math.radians(paleolat)
        delta_lat = math.radians(paleolat - lat)
        delta_lon = math.radians(paleolon - lon)

        a = math.sin(delta_lat / 2) ** 2 + \
            math.cos(lat_rad) * math.cos(paleolat_rad) * math.sin(delta_lon / 2) ** 2
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

        return math.degrees(c)

    def is_outlier_zscore(self, values: List[float], new_value: float) -> Tuple[bool, float]:
        if len(values) < 3:
            return False, 0.0

        mean = np.mean(values)
        std = np.std(values, ddof=1)

        if std == 0:
            return False, 0.0

        z_score = abs((new_value - mean) / std)
        return z_score > self.z_threshold, z_score

    def is_outlier_mad(self, values: List[float], new_value: float) -> Tuple[bool, float]:
        if len(values) < 3:
            return False, 0.0

        median = np.median(values)
        mad = np.median([abs(v - median) for v in values])

        if mad == 0:
            return False, 0.0

        modified_z = 0.6745 * abs(new_value - median) / mad
        return modified_z > self.mad_threshold, modified_z

    def is_outlier_rate_of_change(self, values: List[float], new_value: float) -> Tuple[bool, float]:
        if len(values) < 2:
            return False, 0.0

        recent_diffs = [abs(values[i] - values[i-1]) for i in range(1, len(values))]
        avg_diff = np.mean(recent_diffs)

        if avg_diff == 0:
            return False, 0.0

        last_value = values[-1]
        current_diff = abs(new_value - last_value)
        rate_ratio = current_diff / avg_diff

        return rate_ratio > 5.0, rate_ratio

    def process_point(self, data_point: Dict[str, Any]) -> Tuple[bool, Dict[str, Any]]:
        self.total_count += 1

        declination = self.calculate_declination(
            data_point['lat'], data_point['lon'],
            data_point['paleolat'], data_point['paleolon']
        )
        inclination = self.calculate_inclination(data_point['paleolat'])
        pole_angle = self.calculate_pole_angle(
            data_point['lat'], data_point['lon'],
            data_point['paleolat'], data_point['paleolon']
        )

        if len(self.window) > 0:
            dec_values = [p['declination'] for p in self.window]
            inc_values = [p['inclination'] for p in self.window]
            angle_values = [p['pole_angle'] for p in self.window]

            is_dec_outlier, dec_z = self.is_outlier_zscore(dec_values, declination)
            is_inc_outlier, inc_z = self.is_outlier_mad(incl_values, inclination)
            is_angle_outlier, angle_rate = self.is_outlier_rate_of_change(angle_values, pole_angle)

            is_dec_rate_outlier, dec_rate = self.is_outlier_rate_of_change(dec_values, declination)

            is_outlier = (
                (is_dec_outlier and dec_z > self.z_threshold + 1) or
                (is_inc_outlier and inc_z > self.mad_threshold + 1) or
                (is_angle_outlier and angle_rate > 8.0) or
                (is_dec_rate_outlier and dec_rate > 10.0)
            )

            if is_outlier:
                self.filtered_count += 1
                return False, {
                    'z_score_declination': round(dec_z, 2),
                    'mad_inclination': round(inc_z, 2),
                    'rate_ratio_pole_angle': round(angle_rate, 2),
                    'rate_ratio_declination': round(dec_rate, 2),
                    'is_outlier': True
                }

        self.window.append({
            'declination': declination,
            'inclination': inclination,
            'pole_angle': pole_angle
        })

        return True, {
            'declination': round(declination, 4),
            'inclination': round(inclination, 4),
            'pole_angle': round(pole_angle, 4),
            'is_outlier': False
        }

    def get_stats(self) -> Dict[str, Any]:
        return {
            'total_processed': self.total_count,
            'filtered_outliers': self.filtered_count,
            'accepted_points': self.total_count - self.filtered_count,
            'filter_rate': round(
                self.filtered_count / self.total_count * 100, 2
            ) if self.total_count > 0 else 0
        }


class DataPipeline:
    def __init__(self, filepath: str, enable_outlier_detection: bool = True,
                 window_size: int = 10, z_threshold: float = 3.0):
        self.filepath = filepath
        self.raw_data = None
        self.cleaned_data = None
        self.enable_outlier_detection = enable_outlier_detection
        self.outlier_detector = OutlierDetector(
            window_size=window_size,
            z_threshold=z_threshold
        )
        self.outlier_stats = None

    def read_dat_file(self) -> pd.DataFrame:
        with open(self.filepath, 'r', encoding='utf-8', errors='ignore') as f:
            lines = f.readlines()

        data_rows = []
        headers = None

        for line in lines:
            line = line.strip()
            if not line or line.startswith('#') or line.startswith('>'):
                continue

            if headers is None and re.search(r'[a-zA-Z]', line):
                headers = re.split(r'\s+', line)
                continue

            if headers:
                values = re.split(r'\s+', line)
                if len(values) >= len(headers):
                    data_rows.append(values[:len(headers)])

        if headers is None:
            headers = ['age_ma', 'lat', 'lon', 'paleolat', 'paleolon', 'dp', 'dm']
            for line in lines:
                line = line.strip()
                if not line or line.startswith('#') or line.startswith('>'):
                    continue
                values = re.split(r'\s+', line)
                if len(values) >= 4:
                    try:
                        row = [float(v) for v in values[:7]]
                        while len(row) < 7:
                            row.append(np.nan)
                        data_rows.append(row)
                    except ValueError:
                        continue
            self.raw_data = pd.DataFrame(data_rows, columns=headers)
        else:
            self.raw_data = pd.DataFrame(data_rows, columns=headers)
            self.raw_data = self.raw_data.apply(pd.to_numeric, errors='coerce')

        return self.raw_data

    def clean_data(self) -> pd.DataFrame:
        if self.raw_data is None:
            self.read_dat_file()

        df = self.raw_data.copy()

        df.columns = df.columns.str.lower()

        required_cols = ['age_ma', 'lat', 'lon']
        for col in required_cols:
            if col not in df.columns:
                possible_matches = [c for c in df.columns if col[:3] in c.lower()]
                if possible_matches:
                    df.rename(columns={possible_matches[0]: col}, inplace=True)
                else:
                    raise ValueError(f"Required column '{col}' not found in data")

        if 'paleolat' not in df.columns:
            df['paleolat'] = df['lat']
        if 'paleolon' not in df.columns:
            df['paleolon'] = df['lon']

        df = df.dropna(subset=['age_ma', 'lat', 'lon', 'paleolat', 'paleolon'])

        df = df[(df['lat'] >= -90) & (df['lat'] <= 90)]
        df = df[(df['lon'] >= -180) & (df['lon'] <= 180)]
        df = df[(df['paleolat'] >= -90) & (df['paleolat'] <= 90)]
        df = df[(df['paleolon'] >= -180) & (df['paleolon'] <= 180)]
        df = df[df['age_ma'] >= 0]

        df = df.sort_values('age_ma').reset_index(drop=True)

        df = df.drop_duplicates(subset=['age_ma'], keep='first')

        if len(df) > 1:
            df['age_ma'] = self._smooth_column(df['age_ma'], window=3)
            df['paleolat'] = self._smooth_column(df['paleolat'], window=3)
            df['paleolon'] = self._smooth_column(df['paleolon'], window=3)

        if self.enable_outlier_detection and len(df) > 5:
            df = self._batch_remove_outliers(df)

        self.cleaned_data = df
        return self.cleaned_data

    def _batch_remove_outliers(self, df: pd.DataFrame) -> pd.DataFrame:
        detector = OutlierDetector(window_size=10, z_threshold=3.5)
        valid_indices = []

        for idx, row in df.iterrows():
            data_point = {
                'lat': float(row['lat']),
                'lon': float(row['lon']),
                'paleolat': float(row['paleolat']),
                'paleolon': float(row['paleolon'])
            }
            is_valid, _ = detector.process_point(data_point)
            if is_valid:
                valid_indices.append(idx)

        self.outlier_stats = detector.get_stats()
        return df.loc[valid_indices].reset_index(drop=True)

    def _smooth_column(self, series: pd.Series, window: int = 3) -> pd.Series:
        return series.rolling(window=window, min_periods=1, center=True).mean()

    def get_data_generator(self) -> Generator[Dict[str, Any], None, None]:
        if self.cleaned_data is None:
            self.clean_data()

        self.outlier_detector.reset()

        for _, row in self.cleaned_data.iterrows():
            data_point = {
                'age_ma': float(row['age_ma']),
                'lat': float(row['lat']),
                'lon': float(row['lon']),
                'paleolat': float(row['paleolat']),
                'paleolon': float(row['paleolon']),
                'dp': float(row.get('dp', np.nan)),
                'dm': float(row.get('dm', np.nan))
            }

            if self.enable_outlier_detection:
                is_valid, extra_info = self.outlier_detector.process_point(data_point)
                if is_valid:
                    data_point.update(extra_info)
                    data_point['outlier_detected'] = False
                    yield data_point
                else:
                    continue
            else:
                data_point['outlier_detected'] = False
                yield data_point

        if self.enable_outlier_detection:
            self.outlier_stats = self.outlier_detector.get_stats()

    def get_metadata(self) -> Dict[str, Any]:
        if self.cleaned_data is None:
            self.clean_data()

        df = self.cleaned_data
        metadata = {
            'total_points': len(df),
            'age_range': {
                'min': float(df['age_ma'].min()),
                'max': float(df['age_ma'].max())
            },
            'paleolat_range': {
                'min': float(df['paleolat'].min()),
                'max': float(df['paleolat'].max())
            },
            'paleolon_range': {
                'min': float(df['paleolon'].min()),
                'max': float(df['paleolon'].max())
            },
            'outlier_detection_enabled': self.enable_outlier_detection
        }

        if self.outlier_stats:
            metadata['outlier_stats'] = self.outlier_stats

        return metadata
