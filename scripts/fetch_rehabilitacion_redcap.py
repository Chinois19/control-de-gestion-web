#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Extractor REDCap Rehabilitación / Kinesiólogos Urgencia y Atención Cerrada
Hospital de Villarrica (Proyecto ID 81 — redcap.araucaniasur.cl)
Genera:
  - public/data/rehabilitacion_kinesiologos_cached.json
  - public/data/rehabilitacion_kinesiologos_cached.json.gz
"""
import gzip
import json
import os
from datetime import datetime, timezone
import requests

API_URL = 'https://redcap.araucaniasur.cl/api/'
TOKEN = '4ACF02F92B19CEF4583E7562A26C3D09'

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, 'public', 'data')
OUT_JSON = os.path.join(OUT_DIR, 'rehabilitacion_kinesiologos_cached.json')
OUT_GZ = OUT_JSON + '.gz'

# Campos clínicos/operativos retenidos (sin PII directa de pacientes)
KEEP_FIELDS = [
    'record_id',
    'redcap_event_name',
    'redcap_repeat_instrument',
    'redcap_repeat_instance',
    'fecha_de_atenci_n',
    'edad_en_a_os',
    'bdup_sexo',
    'bdup_prevision',
    'bdup_comunanombre',
    'categorizacion',
    'apoyo_ventilatorio_si_o_no',
    'apoyo_ventilatorio',
    'actividades_que_requieren___1',
    'actividades_que_requieren___2',
    'actividades_que_requieren___3',
    'actividades_que_requieren___4',
    'actividades_que_requieren___5',
    'actividades_que_requieren___6',
    'actividades_que_requieren___7',
    'actividades_que_requieren___8',
    'actividades_que_requieren___9',
    'actividades_que_requieren___10',
    'traslado',
    'destino_del_traslado___1',
    'destino_del_traslado___2',
    'destino_del_traslado___3',
    'destino_del_traslado___4',
    'profesional_que_atiende',
    'registro_de_actividades_kinesilogos_de_urgencia_ho_complete',
]


def is_2025_2026(fecha_str):
    s = str(fecha_str or '').strip()
    return s.startswith('2025-') or s.startswith('2026-')


def main():
    # 1. Consultar metadatos del proyecto
    r_proj = requests.post(
        API_URL,
        data={'token': TOKEN, 'content': 'project', 'format': 'json', 'returnFormat': 'json'},
        timeout=30,
    )
    print(f'[Rehabilitacion REDCap] Project HTTP Status: {r_proj.status_code}')
    r_proj.raise_for_status()
    proj_info = r_proj.json()
    print(f"[Rehabilitacion REDCap] Proyecto #{proj_info.get('project_id')}: {proj_info.get('project_title')}")

    # 2. Descargar registros en formato label
    r_rec = requests.post(
        API_URL,
        data={
            'token': TOKEN,
            'content': 'record',
            'format': 'json',
            'type': 'flat',
            'rawOrLabel': 'label',
            'returnFormat': 'json',
        },
        timeout=120,
    )
    print(f'[Rehabilitacion REDCap] Records HTTP Status: {r_rec.status_code}')
    r_rec.raise_for_status()
    raw_records = r_rec.json()

    filtered = []
    for rec in raw_records:
        if not is_2025_2026(rec.get('fecha_de_atenci_n')):
            continue
        clean = {k: rec.get(k, '') for k in KEEP_FIELDS}
        filtered.append(clean)

    os.makedirs(OUT_DIR, exist_ok=True)
    payload = {
        'lastUpdated': datetime.now(timezone.utc).isoformat(),
        'projectId': proj_info.get('project_id'),
        'projectTitle': proj_info.get('project_title'),
        'apiUrl': API_URL,
        'totalRecords': len(filtered),
        'records': filtered,
    }

    json_bytes = json.dumps(payload, ensure_ascii=False).encode('utf-8')
    with open(OUT_JSON, 'wb') as f:
        f.write(json_bytes)
    with gzip.open(OUT_GZ, 'wb', compresslevel=9) as f:
        f.write(json_bytes)

    print(
        f'[Rehabilitacion REDCap] Guardados {len(filtered)} registros (2025-2026 de {len(raw_records)} totales) '
        f'-> {OUT_JSON} ({len(json_bytes)/1024:.1f} KB) y .gz ({os.path.getsize(OUT_GZ)/1024:.1f} KB)'
    )


if __name__ == '__main__':
    main()
