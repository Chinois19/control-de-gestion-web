# -*- coding: utf-8 -*-
"""
generar_reporte_imagenologia_docx.py
───────────────────────────────────────────────────────────────────────────────
Genera el Reporte Ejecutivo e Institucional en formato Word (.docx) de todas las
dimensiones de Imagenología y Producción (2025 - 2026) para Jefatura:
  Servicio de Salud Araucanía Sur · Hospital de Villarrica

Fuentes de datos (public/data/):
  - radiology_cached.json    (Radiología Convencional)
  - tac_cached.json          (Tomografía Axial Computarizada - TAC)
  - ultrasound_cached.json   (Ultrasonografía / Ecografía)
  - mammography_cached.json  (Mamografía)

Salida:
  Reporte_Imagenologia_Produccion_2025_2026_HVillarrica.docx
"""

import json
import os
import collections
from datetime import datetime
from pathlib import Path

import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker

import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

# ─── RUTAS ──────────────────────────────────────────────────────────────────
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / 'public' / 'data'
CHART_DIR = Path(r'C:\Users\gonza\.gemini\antigravity\brain\bf1ac72e-82ea-4836-a1b5-5631254539d1\scratch\img_charts')
CHART_DIR.mkdir(parents=True, exist_ok=True)
OUT_DOCX = ROOT / 'Reporte_Imagenologia_Produccion_2025_2026_HVillarrica.docx'

# ─── PALETA INSTITUCIONAL SSASUR / HOSPITAL DE VILLARRICA ───────────────────
NAVY_HEX   = '0F294A'   # Azul institucional profundo
BLUE_HEX   = '1D4ED8'   # Azul clínico
TEAL_HEX   = '0D9488'   # Verde-azul gestión
SLATE_HEX  = '475569'   # Gris texto secundario
LIGHT_HEX  = 'F1F5F9'   # Fondo suave tablas/cajas
BORDER_HEX = 'CBD5E1'   # Borde sutil
GREEN_HEX  = '059669'   # Positivo
RED_HEX    = 'DC2626'   # Negativo / alerta
AMBER_HEX  = 'D97706'   # Advertencia

NAVY_RGB  = RGBColor(0x0F, 0x29, 0x4A)
BLUE_RGB  = RGBColor(0x1D, 0x4E, 0xD8)
TEAL_RGB  = RGBColor(0x0D, 0x94, 0x88)
SLATE_RGB = RGBColor(0x47, 0x55, 0x69)
DARK_RGB  = RGBColor(0x1E, 0x29, 0x3B)
GREEN_RGB = RGBColor(0x05, 0x96, 0x69)
RED_RGB   = RGBColor(0xDC, 0x26, 0x26)
AMBER_RGB = RGBColor(0xD9, 0x77, 0x06)

MESES_ES = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
MESES_FULL = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
              'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

def fmt(n):
    return f'{int(round(n)):,}'.replace(',', '.')

def fmt_f(n, d=1):
    return f'{n:,.{d}f}'.replace(',', 'X').replace('.', ',').replace('X', '.')

def fmt_delta_pct(curr, prev):
    if prev == 0:
        return 'N/A'
    pct = (curr - prev) / prev * 100.0
    sign = '+' if pct >= 0 else ''
    return f'{sign}{fmt_f(pct, 1)}%'

def age_group(age):
    if age is None or age < 0:
        return 'Sin Informar'
    if age < 15:
        return '< 15 años (Pediátrico)'
    if age < 40:
        return '15 - 39 años (Joven)'
    if age < 65:
        return '40 - 64 años (Adulto)'
    return '65+ años (Adulto Mayor)'

# ─── CARGA Y NORMALIZACIÓN DE DATOS ─────────────────────────────────────────
def load_unit(filename, unit_name, max_slots, is_mammo=False):
    raw = json.load(open(DATA_DIR / filename, encoding='utf-8'))
    recs = raw.get('records', raw) if isinstance(raw, dict) else raw
    last_upd = raw.get('lastUpdated', '') if isinstance(raw, dict) else ''

    items = []
    max_date = '2025-01-01'
    for r in recs:
        f = str(r.get('fecha_de_atenci_n') or '').strip()[:10]
        if not f or f[:4] not in ('2025', '2026'):
            continue
        if f > max_date:
            max_date = f
        ym = f[:7]
        yr = int(f[:4])
        mo = int(f[5:7])

        est = (r.get('estado_de_atenci_n') or 'Se presentó').strip()
        proc = (r.get('procedencia_de_derivaci_n') or 'Sin Informar').strip()
        mod = (r.get('modalidad_de_atenci_n') or 'Sin Informar').strip()
        if not mod:
            mod = 'Sin Informar'
        orig = (r.get('establecimiento_de_origen') or 'Sin Informar').strip()
        comuna = (r.get('bdup_comunanombre') or 'Sin Informar').strip().upper()
        prev = (r.get('bdup_prevision') or 'Sin Informar').strip()
        sexo = (r.get('bdup_sexo') or 'Sin Informar').strip().upper()
        med = (r.get('funcionario_que_atiende') or 'No Informado').strip()
        pert = (r.get('pertinencia_en_la_derivaci') or 'Sin Informar').strip()
        try:
            edad = int(r.get('edad_en_a_os')) if str(r.get('edad_en_a_os') or '').strip() != '' else -1
        except Exception:
            edad = -1

        exams_list = []
        if is_mammo:
            MAMMO_LABELS = {
                1: 'Mamografía Bilateral',
                2: 'Mamografía Unilateral',
                3: 'Proyección Complementaria',
                4: 'Marcación Preoperatoria',
                5: 'Pieza Operatoria',
                6: 'Mamografía Bilateral 3D (Tomosíntesis)',
                7: 'Mamografía Unilateral 3D',
                8: 'Biopsia Estereotáxica / Core',
                9: 'Otro Procedimiento Mamario',
            }
            for i in range(1, 10):
                if r.get(f'descripci_n_del_ex_men___{i}') == 'Seleccionados':
                    exams_list.append(MAMMO_LABELS[i])
            exams_cnt = 1 if est == 'Se presentó' else 0
            birads = (r.get('birads') or 'Sin Informar').strip()
        else:
            for i in range(1, max_slots + 1):
                k = 'descripci_n_del_ex_men' if i == 1 else f'descripci_n_del_ex_men_{i}'
                val = str(r.get(k) or '').strip()
                if val:
                    exams_list.append(val)
            # En RX/TAC/Eco cada fila realizada cuenta sus exámenes efectivos; si no tiene slot, 0 si no se presentó, 1 si se presentó
            if est == 'Se presentó':
                exams_cnt = len(exams_list) if len(exams_list) > 0 else 1
            else:
                exams_cnt = 0
            birads = ''

        items.append({
            'unit': unit_name,
            'fecha': f, 'ym': ym, 'yr': yr, 'mo': mo,
            'estado': est,
            'is_realizada': (est == 'Se presentó'),
            'is_nsp': (est == 'No se presentó'),
            'exams_cnt': exams_cnt,
            'exams_list': exams_list,
            'proc': proc,
            'mod': mod,
            'orig': orig,
            'comuna': comuna,
            'prev': prev,
            'sexo': sexo,
            'edad_grp': age_group(edad),
            'medico': med,
            'pert': pert,
            'birads': birads,
        })

    return {'unit': unit_name, 'last_updated': last_upd, 'max_date': max_date, 'items': items}

print('Cargando bases de Imagenología...')
U_RX   = load_unit('radiology_cached.json',   'Radiología', 10, False)
U_TAC  = load_unit('tac_cached.json',         'TAC (Scanner)', 4, False)
U_ECO  = load_unit('ultrasound_cached.json',  'Ecografía', 4, False)
U_MAMO = load_unit('mammography_cached.json', 'Mamografía', 9, True)
UNITS = [U_RX, U_TAC, U_ECO, U_MAMO]
ALL_ITEMS = [it for u in UNITS for it in u['items']]
print('Total registros 2025-2026:', len(ALL_ITEMS))

# ─── AGREGACIÓN DE ESTADÍSTICAS ─────────────────────────────────────────────
MONTHS_2025 = [f'2025-{m:02d}' for m in range(1, 13)]
MONTHS_2026 = [f'2026-{m:02d}' for m in range(1, 12)]  # Ene-Nov 2026
ALL_MONTHS  = MONTHS_2025 + MONTHS_2026

def unit_stats(u):
    items = u['items']
    real = [x for x in items if x['is_realizada']]
    nsp  = [x for x in items if x['is_nsp']]

    by_ym_ex  = collections.Counter()
    by_ym_at  = collections.Counter()
    by_ym_nsp = collections.Counter()
    for x in items:
        by_ym_ex[x['ym']] += x['exams_cnt']
        if x['is_realizada']:
            by_ym_at[x['ym']] += 1
        elif x['is_nsp']:
            by_ym_nsp[x['ym']] += 1

    # Totales Ene-Nov 2025 vs Ene-Nov 2026 (comparativo justo mismo período)
    ex_25_full = sum(by_ym_ex[m] for m in MONTHS_2025)
    ex_25_ytd  = sum(by_ym_ex[m] for m in MONTHS_2025[:11])
    ex_26_ytd  = sum(by_ym_ex[m] for m in MONTHS_2026)

    at_25_full = sum(by_ym_at[m] for m in MONTHS_2025)
    at_25_ytd  = sum(by_ym_at[m] for m in MONTHS_2025[:11])
    at_26_ytd  = sum(by_ym_at[m] for m in MONTHS_2026)

    nsp_25_full = sum(by_ym_nsp[m] for m in MONTHS_2025)
    nsp_25_ytd  = sum(by_ym_nsp[m] for m in MONTHS_2025[:11])
    nsp_26_ytd  = sum(by_ym_nsp[m] for m in MONTHS_2026)

    # Dimensiones (sobre realizadas, comparando 2025 vs 2026)
    def dim_counter(key_fn):
        c25, c26 = collections.Counter(), collections.Counter()
        for x in real:
            k = key_fn(x)
            if x['yr'] == 2025:
                c25[k] += x['exams_cnt']
            else:
                c26[k] += x['exams_cnt']
        return c25, c26

    proc_25, proc_26 = dim_counter(lambda x: x['proc'])
    mod_25, mod_26   = dim_counter(lambda x: x['mod'])
    orig_25, orig_26 = dim_counter(lambda x: x['orig'])
    com_25, com_26   = dim_counter(lambda x: x['comuna'])
    prev_25, prev_26 = dim_counter(lambda x: x['prev'])
    sexo_25, sexo_26 = dim_counter(lambda x: x['sexo'])
    edad_25, edad_26 = dim_counter(lambda x: x['edad_grp'])
    med_25, med_26   = dim_counter(lambda x: x['medico'])

    exam_25, exam_26 = collections.Counter(), collections.Counter()
    for x in real:
        for ex_name in x['exams_list']:
            if x['yr'] == 2025:
                exam_25[ex_name] += 1
            else:
                exam_26[ex_name] += 1

    birads_25, birads_26 = dim_counter(lambda x: x['birads'])

    return {
        'unit': u['unit'],
        'max_date': u['max_date'],
        'by_ym_ex': by_ym_ex, 'by_ym_at': by_ym_at, 'by_ym_nsp': by_ym_nsp,
        'ex_25_full': ex_25_full, 'ex_25_ytd': ex_25_ytd, 'ex_26_ytd': ex_26_ytd,
        'at_25_full': at_25_full, 'at_25_ytd': at_25_ytd, 'at_26_ytd': at_26_ytd,
        'nsp_25_full': nsp_25_full, 'nsp_25_ytd': nsp_25_ytd, 'nsp_26_ytd': nsp_26_ytd,
        'proc': (proc_25, proc_26), 'mod': (mod_25, mod_26),
        'orig': (orig_25, orig_26), 'com': (com_25, com_26),
        'prev': (prev_25, prev_26), 'sexo': (sexo_25, sexo_26),
        'edad': (edad_25, edad_26), 'med': (med_25, med_26),
        'exam': (exam_25, exam_26), 'birads': (birads_25, birads_26),
    }

STATS = {u['unit']: unit_stats(u) for u in UNITS}

# Consolidado global
GLOB_BY_YM_EX = collections.Counter()
GLOB_BY_YM_AT = collections.Counter()
for u in UNITS:
    st = STATS[u['unit']]
    for m in ALL_MONTHS:
        GLOB_BY_YM_EX[m] += st['by_ym_ex'][m]
        GLOB_BY_YM_AT[m] += st['by_ym_at'][m]

GLOB_EX_25_FULL = sum(STATS[u['unit']]['ex_25_full'] for u in UNITS)
GLOB_EX_25_YTD  = sum(STATS[u['unit']]['ex_25_ytd']  for u in UNITS)
GLOB_EX_26_YTD  = sum(STATS[u['unit']]['ex_26_ytd']  for u in UNITS)
GLOB_AT_25_FULL = sum(STATS[u['unit']]['at_25_full'] for u in UNITS)
GLOB_AT_25_YTD  = sum(STATS[u['unit']]['at_25_ytd']  for u in UNITS)
GLOB_AT_26_YTD  = sum(STATS[u['unit']]['at_26_ytd']  for u in UNITS)

print(f'Global Exámenes: 2025 Full={GLOB_EX_25_FULL:,} | 2025 Ene-Nov={GLOB_EX_25_YTD:,} | 2026 Ene-Nov={GLOB_EX_26_YTD:,} ({fmt_delta_pct(GLOB_EX_26_YTD, GLOB_EX_25_YTD)})')

# ─── GENERACIÓN DE GRÁFICOS (300 DPI) ────────────────────────────────────────
plt.rcParams['font.sans-serif'] = ['Segoe UI', 'DejaVu Sans', 'Arial']
plt.rcParams['axes.edgecolor'] = '#CBD5E1'
plt.rcParams['axes.linewidth'] = 0.8

UNIT_COLORS = {
    'Radiología':    '#1D4ED8',
    'TAC (Scanner)': '#0D9488',
    'Ecografía':     '#7C3AED',
    'Mamografía':    '#D97706',
}

def style_ax(ax):
    ax.spines['top'].set_visible(False)
    ax.spines['right'].set_visible(False)
    ax.grid(axis='y', linestyle='--', alpha=0.45, color='#CBD5E1')
    ax.set_axisbelow(True)
    ax.yaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))

# Fig 1: Evolución mensual apilada Ene 2025 - Nov 2026
fig, ax = plt.subplots(figsize=(10.5, 4.4), dpi=300)
x_idx = np.arange(len(ALL_MONTHS))
labels_x = [f'{MESES_ES[int(m[5:])]}\n{m[2:4]}' for m in ALL_MONTHS]
bottom = np.zeros(len(ALL_MONTHS))
for u_name in ['Radiología', 'TAC (Scanner)', 'Ecografía', 'Mamografía']:
    vals = np.array([STATS[u_name]['by_ym_ex'][m] for m in ALL_MONTHS])
    ax.bar(x_idx, vals, bottom=bottom, label=u_name, color=UNIT_COLORS[u_name], width=0.68, alpha=0.92)
    bottom += vals
ax.plot(x_idx, bottom, color='#0F294A', marker='o', markersize=4, linewidth=2.0, label='Total Imagenología')
for i, v in enumerate(bottom):
    ax.text(i, v + 120, fmt(v), ha='center', va='bottom', fontsize=6.5, fontweight='bold', color='#0F294A')
ax.axvline(11.5, color='#DC2626', linestyle='--', linewidth=1.2, alpha=0.8)
ax.text(11.65, bottom.max() * 0.96, 'Inicio 2026 →', color='#DC2626', fontsize=8, fontweight='bold')
ax.set_xticks(x_idx)
ax.set_xticklabels(labels_x, fontsize=7.5)
ax.set_ylim(0, bottom.max() * 1.16)
ax.set_title('Evolución Mensual de Prestaciones de Imagenología (Enero 2025 – Noviembre 2026)', fontsize=11.5, fontweight='bold', color='#0F294A', pad=12)
ax.set_ylabel('N° de Exámenes / Prestaciones', fontsize=9, fontweight='bold', color='#334155')
style_ax(ax)
ax.legend(loc='upper left', ncol=5, frameon=True, facecolor='white', edgecolor='#E2E8F0', fontsize=8)
plt.tight_layout()
fig1_path = CHART_DIR / 'fig1_evolucion_global.png'
plt.savefig(fig1_path, dpi=300)
plt.close()

# Fig 2: Comparación YoY mes a mes (Ene-Nov 2025 vs 2026) + línea % incremento
fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(10.2, 5.2), dpi=300, gridspec_kw={'height_ratios': [2.2, 1]}, sharex=True)
m_idx = np.arange(11)
v25 = np.array([GLOB_BY_YM_EX[f'2025-{m:02d}'] for m in range(1, 12)])
v26 = np.array([GLOB_BY_YM_EX[f'2026-{m:02d}'] for m in range(1, 12)])
w = 0.36
ax1.bar(m_idx - w/2, v25, width=w, color='#94A3B8', label='2025 (Ene–Nov)')
ax1.bar(m_idx + w/2, v26, width=w, color='#1D4ED8', label='2026 (Ene–Nov)')
for i in range(11):
    ax1.text(i - w/2, v25[i] + 80, fmt(v25[i]), ha='center', va='bottom', fontsize=6.5, color='#475569')
    ax1.text(i + w/2, v26[i] + 80, fmt(v26[i]), ha='center', va='bottom', fontsize=6.8, fontweight='bold', color='#1D4ED8')
ax1.set_ylim(0, max(v25.max(), v26.max()) * 1.18)
ax1.set_title('Comparativo Interanual Mes a Mes: Producción Total Imagenología (2025 vs. 2026)', fontsize=11.5, fontweight='bold', color='#0F294A', pad=10)
ax1.set_ylabel('Prestaciones', fontsize=9, fontweight='bold', color='#334155')
style_ax(ax1)
ax1.legend(loc='upper left', frameon=True, facecolor='white', fontsize=8.5)

pcts = (v26 - v25) / v25 * 100.0
bar_cols = ['#059669' if p >= 0 else '#DC2626' for p in pcts]
ax2.bar(m_idx, pcts, color=bar_cols, width=0.5, alpha=0.88)
ax2.axhline(0, color='#334155', linewidth=0.9)
for i, p in enumerate(pcts):
    va = 'bottom' if p >= 0 else 'top'
    off = 1.2 if p >= 0 else -1.5
    ax2.text(i, p + off, f'{p:+.1f}%', ha='center', va=va, fontsize=7.5, fontweight='bold', color=bar_cols[i])
ax2.set_xticks(m_idx)
ax2.set_xticklabels([MESES_ES[m] for m in range(1, 12)], fontsize=8.5, fontweight='bold')
ax2.set_ylabel('Var. % YoY', fontsize=8.5, fontweight='bold', color='#334155')
ax2.set_ylim(min(-15, pcts.min() * 1.3), max(25, pcts.max() * 1.28))
ax2.spines['top'].set_visible(False)
ax2.spines['right'].set_visible(False)
ax2.grid(axis='y', linestyle='--', alpha=0.45, color='#CBD5E1')
plt.tight_layout()
fig2_path = CHART_DIR / 'fig2_yoy_mensual.png'
plt.savefig(fig2_path, dpi=300)
plt.close()

# Fig 3-6: Gráficos específicos por cada unidad (YoY mensual + dimensión clave)
def make_unit_chart(u_name, out_name, accent_color):
    st = STATS[u_name]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 3.8), dpi=300, gridspec_kw={'width_ratios': [1.65, 1]})
    m_idx = np.arange(11)
    v25 = np.array([st['by_ym_ex'][f'2025-{m:02d}'] for m in range(1, 12)])
    v26 = np.array([st['by_ym_ex'][f'2026-{m:02d}'] for m in range(1, 12)])
    w = 0.37
    ax1.bar(m_idx - w/2, v25, width=w, color='#CBD5E1', label='2025')
    ax1.bar(m_idx + w/2, v26, width=w, color=accent_color, label='2026')
    for i in range(11):
        diff_p = (v26[i] - v25[i]) / v25[i] * 100 if v25[i] > 0 else 0
        ax1.text(i + w/2, v26[i] + max(v26.max(), v25.max())*0.02, f'{diff_p:+.0f}%', ha='center', va='bottom', fontsize=6.2, fontweight='bold',
                 color='#059669' if diff_p >= 0 else '#DC2626')
    ax1.set_xticks(m_idx)
    ax1.set_xticklabels([MESES_ES[m] for m in range(1, 12)], fontsize=8)
    ax1.set_ylim(0, max(v25.max(), v26.max()) * 1.18)
    ax1.set_title(f'{u_name}: Comparativo Mensual 2025 vs. 2026 (Ene–Nov)', fontsize=10, fontweight='bold', color='#0F294A')
    ax1.set_ylabel('Prestaciones', fontsize=8.5, fontweight='bold')
    style_ax(ax1)
    ax1.legend(loc='upper left', fontsize=8, frameon=True)

    # Panel derecho: Procedencia 2025 vs 2026 (o Modalidad en Mamografía)
    if u_name == 'Mamografía':
        d25, d26 = st['mod']
        cats = [k for k, _ in (d25 + d26).most_common(4)]
        right_title = 'Resolución por Modalidad'
    else:
        d25, d26 = st['proc']
        cats = [k for k, _ in (d25 + d26).most_common(4) if k != 'Sin Informar']
        right_title = 'Demanda por Procedencia Clínica'
    y_i = np.arange(len(cats))
    c25_v = [d25[c] for c in cats]
    c26_v = [d26[c] for c in cats]
    ax2.barh(y_i - 0.18, c25_v, height=0.34, color='#94A3B8', label='2025 (Año)')
    ax2.barh(y_i + 0.18, c26_v, height=0.34, color=accent_color, label='2026 (Ene-Nov)')
    ax2.set_yticks(y_i)
    ax2.set_yticklabels([c[:20] for c in cats], fontsize=8)
    ax2.invert_yaxis()
    ax2.set_title(right_title, fontsize=10, fontweight='bold', color='#0F294A')
    ax2.spines['top'].set_visible(False)
    ax2.spines['right'].set_visible(False)
    ax2.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
    ax2.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
    for i in range(len(cats)):
        ax2.text(c26_v[i] + max(max(c25_v), max(c26_v))*0.02, i + 0.18, fmt(c26_v[i]), va='center', fontsize=7, fontweight='bold', color=accent_color)
    ax2.set_xlim(0, max(max(c25_v), max(c26_v)) * 1.24)
    ax2.legend(loc='lower right', fontsize=7.5, frameon=True)

    plt.tight_layout()
    p = CHART_DIR / out_name
    plt.savefig(p, dpi=300)
    plt.close()
    return p

fig3_path = make_unit_chart('Radiología',    'fig3_radiologia.png', '#1D4ED8')
fig4_path = make_unit_chart('TAC (Scanner)', 'fig4_tac.png',        '#0D9488')
fig5_path = make_unit_chart('Ecografía',     'fig5_eco.png',        '#7C3AED')
fig6_path = make_unit_chart('Mamografía',    'fig6_mamo.png',       '#D97706')

# Fig 7: Participación por unidad (2025 vs 2026) + Crecimiento YoY por unidad
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 3.8), dpi=300, gridspec_kw={'width_ratios': [1.2, 1]})
u_names = ['Radiología', 'TAC (Scanner)', 'Ecografía', 'Mamografía']
u_cols  = [UNIT_COLORS[u] for u in u_names]
v25_u = [STATS[u]['ex_25_ytd'] for u in u_names]
v26_u = [STATS[u]['ex_26_ytd'] for u in u_names]
y_u = np.arange(len(u_names))
ax1.barh(y_u - 0.18, v25_u, height=0.34, color='#94A3B8', label='2025 (Ene–Nov)')
ax1.barh(y_u + 0.18, v26_u, height=0.34, color=u_cols, alpha=0.92, label='2026 (Ene–Nov)')
ax1.set_yticks(y_u); ax1.set_yticklabels(u_names, fontsize=8.5, fontweight='bold')
ax1.invert_yaxis()
ax1.set_title('Producción Acumulada Ene–Nov por Unidad', fontsize=10, fontweight='bold', color='#0F294A')
ax1.spines['top'].set_visible(False); ax1.spines['right'].set_visible(False)
ax1.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax1.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i in range(len(u_names)):
    ax1.text(v26_u[i] + max(v26_u)*0.02, i + 0.18, fmt(v26_u[i]), va='center', fontsize=7.5, fontweight='bold', color=u_cols[i])
ax1.set_xlim(0, max(max(v25_u), max(v26_u)) * 1.24)
ax1.legend(loc='lower right', fontsize=8, frameon=True)

yoy_u = [(v26_u[i] - v25_u[i]) / v25_u[i] * 100 if v25_u[i] else 0 for i in range(len(u_names))]
c_yoy = ['#059669' if p >= 0 else '#DC2626' for p in yoy_u]
ax2.barh(y_u, yoy_u, height=0.45, color=c_yoy, alpha=0.88)
ax2.axvline(0, color='#334155', linewidth=0.9)
ax2.set_yticks(y_u); ax2.set_yticklabels(u_names, fontsize=8.5)
ax2.invert_yaxis()
ax2.set_title('Crecimiento Interanual (Var. % YoY)', fontsize=10, fontweight='bold', color='#0F294A')
ax2.spines['top'].set_visible(False); ax2.spines['right'].set_visible(False)
ax2.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
for i, p in enumerate(yoy_u):
    ax2.text(p + (0.8 if p >= 0 else -0.8), i, f'{p:+.1f}%', va='center', ha='left' if p >= 0 else 'right', fontsize=8, fontweight='bold', color=c_yoy[i])
ax2.set_xlim(min(-10, min(yoy_u) - 5), max(25, max(yoy_u) * 1.28))
plt.tight_layout()
fig7_path = CHART_DIR / 'fig7_participacion_unidades.png'
plt.savefig(fig7_path, dpi=300)
plt.close()

# Fig 8: Mamografía Realizadas vs NSP + % NSP mensual (2025-2026) y BI-RADS
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 3.9), dpi=300, gridspec_kw={'width_ratios': [1.55, 1]})
m_st = STATS['Mamografía']
m_real = np.array([m_st['by_ym_at'][m] for m in ALL_MONTHS])
m_nsp  = np.array([m_st['by_ym_nsp'][m] for m in ALL_MONTHS])
m_tot  = m_real + m_nsp
m_pct_nsp = np.where(m_tot > 0, m_nsp / m_tot * 100, 0)
mx = np.arange(len(ALL_MONTHS))
ax1.bar(mx, m_real, color='#D97706', alpha=0.88, label='Realizadas (Se presentó)')
ax1.bar(mx, m_nsp, bottom=m_real, color='#DC2626', alpha=0.78, label='Inasistencias (NSP)')
ax1_t = ax1.twinx()
ax1_t.plot(mx, m_pct_nsp, color='#0F294A', marker='o', markersize=3.5, linewidth=1.8, label='% NSP')
ax1_t.set_ylim(0, max(35, m_pct_nsp.max() * 1.25))
ax1_t.set_ylabel('% NSP', fontsize=8, fontweight='bold', color='#0F294A')
ax1_t.spines['top'].set_visible(False)
ax1.set_xticks(mx[::2]); ax1.set_xticklabels([f'{MESES_ES[int(m[5:])]}\n{m[2:4]}' for m in ALL_MONTHS[::2]], fontsize=7.5)
ax1.set_title('Mamografía: Realizadas vs. NSP y Tasa % NSP', fontsize=9.8, fontweight='bold', color='#0F294A')
ax1.set_ylabel('Citas', fontsize=8.5, fontweight='bold')
style_ax(ax1)
h1, l1 = ax1.get_legend_handles_labels(); h2, l2 = ax1_t.get_legend_handles_labels()
ax1.legend(h1 + h2, l1 + l2, loc='upper left', fontsize=7, frameon=True, ncol=2)

b25_c, b26_c = m_st['birads']
b_cats = [k for k, _ in (b25_c + b26_c).most_common(7) if k and k != 'Sin Informar']
by = np.arange(len(b_cats))
ax2.barh(by - 0.18, [b25_c[c] for c in b_cats], height=0.34, color='#CBD5E1', label='2025')
ax2.barh(by + 0.18, [b26_c[c] for c in b_cats], height=0.34, color='#D97706', label='2026')
ax2.set_yticks(by); ax2.set_yticklabels([c[:18] for c in b_cats], fontsize=7.8)
ax2.invert_yaxis()
ax2.set_title('Distribución por Categoría BI-RADS', fontsize=9.8, fontweight='bold', color='#0F294A')
ax2.spines['top'].set_visible(False); ax2.spines['right'].set_visible(False)
ax2.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
for i, c in enumerate(b_cats):
    ax2.text(b26_c[c] + max(b26_c.values())*0.02, i + 0.18, fmt(b26_c[c]), va='center', fontsize=6.8, fontweight='bold', color='#B45309')
ax2.set_xlim(0, max(max(b25_c.values(), default=1), max(b26_c.values(), default=1)) * 1.24)
ax2.legend(loc='lower right', fontsize=7.5, frameon=True)
plt.tight_layout()
fig8_path = CHART_DIR / 'fig8_mamografia_nsp_birads.png'
plt.savefig(fig8_path, dpi=300)
plt.close()

# Helper agregador para gráficos transversales
def agg_dim_pre(dim_key):
    c25, c26 = collections.Counter(), collections.Counter()
    for u in UNITS:
        d25, d26 = STATS[u['unit']][dim_key]
        c25.update(d25); c26.update(d26)
    return c25, c26

# Fig 9: Procedencia Clínica por Unidad (100% stacked 2026) + Comparativo 2025 vs 2026
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 3.8), dpi=300, gridspec_kw={'width_ratios': [1.15, 1]})
p_cats = ['Urgencia', 'Atención Abierta', 'Atención Cerrada']
p_cols = ['#DC2626', '#1D4ED8', '#059669']
y_u = np.arange(len(u_names))
left_pct = np.zeros(len(u_names))
for pc, pcol in zip(p_cats, p_cols):
    pcts_u = []
    for u in u_names:
        tot_u = max(1, sum(STATS[u]['proc'][1].values()))
        pcts_u.append(STATS[u]['proc'][1][pc] / tot_u * 100)
    pcts_u = np.array(pcts_u)
    ax1.barh(y_u, pcts_u, left=left_pct, height=0.52, color=pcol, alpha=0.88, label=pc)
    for i, val in enumerate(pcts_u):
        if val >= 8:
            ax1.text(left_pct[i] + val/2, i, f'{val:.0f}%', ha='center', va='center', color='white', fontsize=7.5, fontweight='bold')
    left_pct += pcts_u
ax1.set_yticks(y_u); ax1.set_yticklabels(u_names, fontsize=8.5, fontweight='bold')
ax1.invert_yaxis(); ax1.set_xlim(0, 100)
ax1.set_title('Composición % por Procedencia (2026)', fontsize=10, fontweight='bold', color='#0F294A')
ax1.spines['top'].set_visible(False); ax1.spines['right'].set_visible(False)
ax1.legend(loc='lower center', bbox_to_anchor=(0.5, -0.25), ncol=3, fontsize=7.5, frameon=True)

pr25_g, pr26_g = agg_dim_pre('proc')
yp = np.arange(len(p_cats))
ax2.barh(yp - 0.18, [pr25_g[c] for c in p_cats], height=0.34, color='#94A3B8', label='2025 (Año)')
ax2.barh(yp + 0.18, [pr26_g[c] for c in p_cats], height=0.34, color=p_cols, alpha=0.9, label='2026 (Ene–Nov)')
ax2.set_yticks(yp); ax2.set_yticklabels(p_cats, fontsize=8.2)
ax2.invert_yaxis()
ax2.set_title('Volumen Global por Procedencia', fontsize=10, fontweight='bold', color='#0F294A')
ax2.spines['top'].set_visible(False); ax2.spines['right'].set_visible(False)
ax2.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax2.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i, c in enumerate(p_cats):
    ax2.text(pr26_g[c] + max(pr26_g.values())*0.02, i + 0.18, fmt(pr26_g[c]), va='center', fontsize=7.5, fontweight='bold', color=p_cols[i])
ax2.set_xlim(0, max(max(pr25_g.values()), max(pr26_g.values())) * 1.24)
ax2.legend(loc='lower right', fontsize=7.5, frameon=True)
plt.tight_layout()
fig9_path = CHART_DIR / 'fig9_procedencia_global.png'
plt.savefig(fig9_path, dpi=300)
plt.close()

# Fig 10: Modalidad de Resolución (Global + desglose Convenio/Operativo)
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 3.6), dpi=300, gridspec_kw={'width_ratios': [1.2, 1]})
m25_g, m26_g = agg_dim_pre('mod')
m_cats = [k for k, _ in (m25_g + m26_g).most_common(5)]
ym = np.arange(len(m_cats))
ax1.barh(ym - 0.18, [m25_g[c] for c in m_cats], height=0.34, color='#94A3B8', label='2025 (Año)')
ax1.barh(ym + 0.18, [m26_g[c] for c in m_cats], height=0.34, color='#0D9488', label='2026 (Ene–Nov)')
ax1.set_yticks(ym); ax1.set_yticklabels([c[:26] for c in m_cats], fontsize=8)
ax1.invert_yaxis()
ax1.set_title('Producción Global por Modalidad', fontsize=10, fontweight='bold', color='#0F294A')
ax1.spines['top'].set_visible(False); ax1.spines['right'].set_visible(False)
ax1.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax1.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i, c in enumerate(m_cats):
    ax1.text(m26_g[c] + max(m26_g.values())*0.02, i + 0.18, fmt(m26_g[c]), va='center', fontsize=7.2, fontweight='bold', color='#0D9488')
ax1.set_xlim(0, max(max(m25_g.values()), max(m26_g.values())) * 1.24)
ax1.legend(loc='lower right', fontsize=7.5, frameon=True)

# % No Institucional (Convenio / Operativo / Compra / Privado) por Unidad en 2026
no_inst_pct = []
for u in u_names:
    tot_u = max(1, sum(STATS[u]['mod'][1].values()))
    inst_u = STATS[u]['mod'][1]['Institucional']
    no_inst_pct.append((tot_u - inst_u) / tot_u * 100)
ax2.bar(np.arange(len(u_names)), no_inst_pct, color=u_cols, width=0.5, alpha=0.9)
ax2.set_xticks(np.arange(len(u_names))); ax2.set_xticklabels(['RX', 'TAC', 'ECO', 'MAMO'], fontsize=8.5, fontweight='bold')
ax2.set_ylim(0, max(60, max(no_inst_pct) * 1.25))
ax2.set_title('% Producción Externa / Convenio / Operativo (2026)', fontsize=9.5, fontweight='bold', color='#0F294A')
ax2.set_ylabel('% sobre total unidad', fontsize=8.5)
style_ax(ax2)
for i, p in enumerate(no_inst_pct):
    ax2.text(i, p + 1.5, f'{p:.1f}%', ha='center', va='bottom', fontsize=8, fontweight='bold', color=u_cols[i])
plt.tight_layout()
fig10_path = CHART_DIR / 'fig10_modalidad_global.png'
plt.savefig(fig10_path, dpi=300)
plt.close()

# Fig 11: Territorio (Top 8 Comunas y Top 10 Establecimientos)
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.0), dpi=300)
c25_g, c26_g = agg_dim_pre('com')
com_top = [k for k, _ in (c25_g + c26_g).most_common(8)]
yc = np.arange(len(com_top))
ax1.barh(yc - 0.18, [c25_g[c] for c in com_top], height=0.34, color='#CBD5E1', label='2025')
ax1.barh(yc + 0.18, [c26_g[c] for c in com_top], height=0.34, color='#1D4ED8', label='2026')
ax1.set_yticks(yc); ax1.set_yticklabels([c[:18] for c in com_top], fontsize=7.8)
ax1.invert_yaxis()
ax1.set_title('Top 8 Comunas de Residencia', fontsize=10, fontweight='bold', color='#0F294A')
ax1.spines['top'].set_visible(False); ax1.spines['right'].set_visible(False)
ax1.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax1.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i, c in enumerate(com_top):
    ax1.text(c26_g[c] + max(c26_g.values())*0.02, i + 0.18, fmt(c26_g[c]), va='center', fontsize=6.8, fontweight='bold', color='#1D4ED8')
ax1.set_xlim(0, max(max(c25_g.values()), max(c26_g.values())) * 1.24)
ax1.legend(loc='lower right', fontsize=7.5, frameon=True)

o25_g, o26_g = agg_dim_pre('orig')
orig_top = [k for k, _ in (o25_g + o26_g).most_common(10)]
yo = np.arange(len(orig_top))
ax2.barh(yo - 0.18, [o25_g[c] for c in orig_top], height=0.34, color='#CBD5E1', label='2025')
ax2.barh(yo + 0.18, [o26_g[c] for c in orig_top], height=0.34, color='#0D9488', label='2026')
ax2.set_yticks(yo); ax2.set_yticklabels([c[:24] for c in orig_top], fontsize=7.2)
ax2.invert_yaxis()
ax2.set_title('Top 10 Establecimientos Derivadores', fontsize=10, fontweight='bold', color='#0F294A')
ax2.spines['top'].set_visible(False); ax2.spines['right'].set_visible(False)
ax2.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax2.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i, c in enumerate(orig_top):
    ax2.text(o26_g[c] + max(o26_g.values())*0.02, i + 0.18, fmt(o26_g[c]), va='center', fontsize=6.8, fontweight='bold', color='#0D9488')
ax2.set_xlim(0, max(max(o25_g.values()), max(o26_g.values())) * 1.24)
ax2.legend(loc='lower right', fontsize=7.5, frameon=True)
plt.tight_layout()
fig11_path = CHART_DIR / 'fig11_territorio_red.png'
plt.savefig(fig11_path, dpi=300)
plt.close()

# Fig 12: Perfil Demográfico (Grupo Etario) y Previsional (Top 6 Previsiones)
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 3.7), dpi=300)
ed25_g, ed26_g = agg_dim_pre('edad')
ed_cats = [k for k in ['< 15 años (Pediátrico)', '15 - 39 años (Joven)', '40 - 64 años (Adulto)', '65+ años (Adulto Mayor)'] if ed25_g[k] or ed26_g[k]]
ye = np.arange(len(ed_cats))
ax1.barh(ye - 0.18, [ed25_g[c] for c in ed_cats], height=0.34, color='#94A3B8', label='2025')
ax1.barh(ye + 0.18, [ed26_g[c] for c in ed_cats], height=0.34, color='#7C3AED', label='2026')
ax1.set_yticks(ye); ax1.set_yticklabels(ed_cats, fontsize=8)
ax1.invert_yaxis()
ax1.set_title('Producción por Grupo Etario', fontsize=10, fontweight='bold', color='#0F294A')
ax1.spines['top'].set_visible(False); ax1.spines['right'].set_visible(False)
ax1.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax1.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i, c in enumerate(ed_cats):
    ax1.text(ed26_g[c] + max(ed26_g.values())*0.02, i + 0.18, fmt(ed26_g[c]), va='center', fontsize=7.2, fontweight='bold', color='#7C3AED')
ax1.set_xlim(0, max(max(ed25_g.values()), max(ed26_g.values())) * 1.24)
ax1.legend(loc='lower right', fontsize=7.5, frameon=True)

pr25_g, pr26_g = agg_dim_pre('prev')
pr_top = [k for k, _ in (pr25_g + pr26_g).most_common(6)]
ypr = np.arange(len(pr_top))
ax2.barh(ypr - 0.18, [pr25_g[c] for c in pr_top], height=0.34, color='#94A3B8', label='2025')
ax2.barh(ypr + 0.18, [pr26_g[c] for c in pr_top], height=0.34, color='#0F294A', label='2026')
ax2.set_yticks(ypr); ax2.set_yticklabels([c[:20] for c in pr_top], fontsize=8)
ax2.invert_yaxis()
ax2.set_title('Top 6 Previsiones de Salud', fontsize=10, fontweight='bold', color='#0F294A')
ax2.spines['top'].set_visible(False); ax2.spines['right'].set_visible(False)
ax2.grid(axis='x', linestyle='--', alpha=0.45, color='#CBD5E1')
ax2.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f'{int(x):,}'.replace(',', '.')))
for i, c in enumerate(pr_top):
    ax2.text(pr26_g[c] + max(pr26_g.values())*0.02, i + 0.18, fmt(pr26_g[c]), va='center', fontsize=7.2, fontweight='bold', color='#0F294A')
ax2.set_xlim(0, max(max(pr25_g.values()), max(pr26_g.values())) * 1.24)
ax2.legend(loc='lower right', fontsize=7.5, frameon=True)
plt.tight_layout()
fig12_path = CHART_DIR / 'fig12_demografia_prevision.png'
plt.savefig(fig12_path, dpi=300)
plt.close()

# ─── UTILIDADES XML PARA PYTHON-DOCX ────────────────────────────────────────
def set_cell_bg(cell, hex_color):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)

def set_cell_margins(cell, top=90, bottom=90, left=130, right=130):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in (('top', top), ('bottom', bottom), ('left', left), ('right', right)):
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_table_borders(table, color=BORDER_HEX):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="6" w:space="0" w:color="{NAVY_HEX}"/>'
        f'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="{NAVY_HEX}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def add_page_number_to_run(run):
    fldChar1 = OxmlElement('w:fldChar')
    fldChar1.set(qn('w:fldCharType'), 'begin')
    instrText = OxmlElement('w:instrText')
    instrText.set(qn('xml:space'), 'preserve')
    instrText.text = 'PAGE'
    fldChar2 = OxmlElement('w:fldChar')
    fldChar2.set(qn('w:fldCharType'), 'separate')
    fldChar3 = OxmlElement('w:fldChar')
    fldChar3.set(qn('w:fldCharType'), 'end')
    r = run._r
    r.append(fldChar1)
    r.append(instrText)
    r.append(fldChar2)
    r.append(fldChar3)

def add_toc_field(paragraph):
    run = paragraph.add_run()
    fldChar1 = OxmlElement('w:fldChar')
    fldChar1.set(qn('w:fldCharType'), 'begin')
    instrText = OxmlElement('w:instrText')
    instrText.set(qn('xml:space'), 'preserve')
    instrText.text = 'TOC \\o "1-3" \\h \\z \\u'
    fldChar2 = OxmlElement('w:fldChar')
    fldChar2.set(qn('w:fldCharType'), 'separate')
    fldChar3 = OxmlElement('w:fldChar')
    fldChar3.set(qn('w:fldCharType'), 'end')
    r = run._r
    r.append(fldChar1)
    r.append(instrText)
    r.append(fldChar2)
    r.append(fldChar3)

def add_callout(doc, title, bullets, accent_hex=BLUE_HEX, bg_hex=LIGHT_HEX):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tbl.columns[0].width = Inches(6.6)
    cell = tbl.cell(0, 0)
    set_cell_bg(cell, bg_hex)
    set_cell_margins(cell, top=140, bottom=140, left=200, right=180)
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:left w:val="single" w:sz="24" w:space="0" w:color="{accent_hex}"/>'
        f'<w:top w:val="none"/><w:right w:val="none"/><w:bottom w:val="none"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(borders)
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(4)
    rt = p.add_run(title)
    rt.bold = True
    rt.font.size = Pt(10.5)
    rt.font.color.rgb = NAVY_RGB
    for b_bold, b_text in bullets:
        bp = cell.add_paragraph()
        bp.paragraph_format.space_before = Pt(2)
        bp.paragraph_format.space_after = Pt(2)
        bp.paragraph_format.left_indent = Inches(0.12)
        rb = bp.add_run('• ' + b_bold)
        rb.bold = True
        rb.font.size = Pt(9.5)
        rb.font.color.rgb = DARK_RGB
        rt2 = bp.add_run(b_text)
        rt2.font.size = Pt(9.5)
        rt2.font.color.rgb = SLATE_RGB
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def add_styled_table(doc, headers, rows, col_widths=None, right_align_cols=None, highlight_last_row=False):
    right_align_cols = set(right_align_cols or [])
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl)

    # Header
    hdr_row = tbl.rows[0]
    trPr = hdr_row._tr.get_or_add_trPr()
    trPr.append(OxmlElement('w:tblHeader'))
    for j, h in enumerate(headers):
        cell = hdr_row.cells[j]
        if col_widths:
            cell.width = Inches(col_widths[j])
        set_cell_bg(cell, NAVY_HEX)
        set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j in right_align_cols else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(str(h))
        r.bold = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    # Body
    for i, rdata in enumerate(rows):
        row = tbl.rows[i + 1]
        is_last = highlight_last_row and (i == len(rows) - 1)
        bg = 'E2E8F0' if is_last else (LIGHT_HEX if i % 2 == 1 else 'FFFFFF')
        for j, val in enumerate(rdata):
            cell = row.cells[j]
            if col_widths:
                cell.width = Inches(col_widths[j])
            set_cell_bg(cell, bg)
            set_cell_margins(cell, top=75, bottom=75, left=100, right=100)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j in right_align_cols else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            s_val = str(val)
            r = p.add_run(s_val)
            r.font.size = Pt(8.5)
            r.bold = is_last or (j == 0)
            if s_val.startswith('+') and '%' in s_val:
                r.font.color.rgb = GREEN_RGB
                r.bold = True
            elif s_val.startswith('-') and '%' in s_val:
                r.font.color.rgb = RED_RGB
                r.bold = True
            else:
                r.font.color.rgb = NAVY_RGB if is_last else DARK_RGB
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def add_h1(doc, text):
    p = doc.add_heading(text, level=1)
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.keep_with_next = True
    for r in p.runs:
        r.font.name = 'Segoe UI'
        r.font.size = Pt(15)
        r.font.bold = True
        r.font.color.rgb = NAVY_RGB
    # Línea inferior decorativa
    pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="12" w:space="4" w:color="{BLUE_HEX}"/></w:pBdr>')
    p._p.get_or_add_pPr().append(pBdr)
    return p

def add_h2(doc, text):
    p = doc.add_heading(text, level=2)
    p.paragraph_format.space_before = Pt(11)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    for r in p.runs:
        r.font.name = 'Segoe UI'
        r.font.size = Pt(12)
        r.font.bold = True
        r.font.color.rgb = BLUE_RGB
    return p

def add_body(doc, text, bold_prefix=None):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.size = Pt(10)
        rb.font.color.rgb = NAVY_RGB
    r = p.add_run(text)
    r.font.size = Pt(10)
    r.font.color.rgb = DARK_RGB
    return p

# ─── CONSTRUCCIÓN DEL DOCUMENTO WORD ────────────────────────────────────────
doc = Document()

# Estilo base
normal_style = doc.styles['Normal']
normal_style.font.name = 'Segoe UI'
normal_style.font.size = Pt(10)
normal_style.font.color.rgb = DARK_RGB

# Márgenes y página Carta
section = doc.sections[0]
section.page_width = Inches(8.5)
section.page_height = Inches(11.0)
section.top_margin = Inches(0.85)
section.bottom_margin = Inches(0.85)
section.left_margin = Inches(0.9)
section.right_margin = Inches(0.9)
section.different_first_page_header_footer = True

# Encabezado institucional (páginas 2+)
hdr = section.header
hp = hdr.paragraphs[0]
hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
hr = hp.add_run('Servicio de Salud Araucanía Sur · Hospital de Villarrica  |  Informe de Producción Imagenología 2025–2026')
hr.font.size = Pt(8)
hr.font.color.rgb = SLATE_RGB
hp._p.get_or_add_pPr().append(parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="4" w:space="3" w:color="{BORDER_HEX}"/></w:pBdr>'))

# Pie de página institucional (páginas 2+)
ftr = section.footer
fp = ftr.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
fp._p.get_or_add_pPr().append(parse_xml(f'<w:pBdr {nsdecls("w")}><w:top w:val="single" w:sz="4" w:space="3" w:color="{BORDER_HEX}"/></w:pBdr>'))
fr1 = fp.add_run('Unidad de Control de Gestión · Hospital de Villarrica   |   Página ')
fr1.font.size = Pt(8)
fr1.font.color.rgb = SLATE_RGB
fr_pg = fp.add_run()
fr_pg.font.size = Pt(8)
fr_pg.font.bold = True
fr_pg.font.color.rgb = NAVY_RGB
add_page_number_to_run(fr_pg)

# ═══ PORTADA INSTITUCIONAL ══════════════════════════════════════════════════
banner = doc.add_table(rows=1, cols=1)
banner.alignment = WD_TABLE_ALIGNMENT.CENTER
banner.autofit = False
banner.columns[0].width = Inches(6.7)
bcell = banner.cell(0, 0)
set_cell_bg(bcell, NAVY_HEX)
set_cell_margins(bcell, top=260, bottom=260, left=260, right=260)
bp1 = bcell.paragraphs[0]
bp1.paragraph_format.space_after = Pt(4)
br1 = bp1.add_run('MINISTERIO DE SALUD · GOBIERNO DE CHILE')
br1.font.size = Pt(9.5)
br1.font.bold = True
br1.font.color.rgb = RGBColor(0x93, 0xC5, 0xFD)

bp2 = bcell.add_paragraph()
bp2.paragraph_format.space_after = Pt(2)
br2 = bp2.add_run('SERVICIO DE SALUD ARAUCANÍA SUR')
br2.font.size = Pt(14)
br2.font.bold = True
br2.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

bp3 = bcell.add_paragraph()
bp3.paragraph_format.space_after = Pt(0)
br3 = bp3.add_run('HOSPITAL DE VILLARRICA · NODO LACUSTRE')
br3.font.size = Pt(11.5)
br3.font.bold = True
br3.font.color.rgb = RGBColor(0x5E, 0xEA, 0xD4)

for _ in range(3):
    doc.add_paragraph()

tp = doc.add_paragraph()
tp.paragraph_format.space_after = Pt(10)
tr = tp.add_run('INFORME INTEGRAL DE PRODUCCIÓN\nE INDICADORES DE GESTIÓN DE IMAGENOLOGÍA')
tr.font.size = Pt(23)
tr.font.bold = True
tr.font.color.rgb = NAVY_RGB

subp = doc.add_paragraph()
subp.paragraph_format.space_after = Pt(18)
subr = subp.add_run('Análisis Multidimensional, Evolución Mensual 2025–2026 y Variación Interanual por Unidad Diagnóstica\n(Radiología Convencional, TAC / Scanner, Ultrasonografía y Mamografía)')
subr.font.size = Pt(12)
subr.font.color.rgb = BLUE_RGB

# Tarjetas KPI de Portada
kpi_tbl = doc.add_table(rows=2, cols=4)
kpi_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
kpi_tbl.autofit = False
k_data = [
    ('PRESTACIONES 2025 (AÑO)', fmt(GLOB_EX_25_FULL), 'Ene–Nov 2025: ' + fmt(GLOB_EX_25_YTD), NAVY_HEX),
    ('PRESTACIONES 2026 (ENE–NOV)', fmt(GLOB_EX_26_YTD), 'Var. YoY: ' + fmt_delta_pct(GLOB_EX_26_YTD, GLOB_EX_25_YTD), BLUE_HEX),
    ('ATENCIONES 2026 (ENE–NOV)', fmt(GLOB_AT_26_YTD), 'Var. YoY: ' + fmt_delta_pct(GLOB_AT_26_YTD, GLOB_AT_25_YTD), TEAL_HEX),
    ('CORTE DE DATOS', '27-11-2026', '4 Unidades Diagnósticas', AMBER_HEX),
]
for idx, (lbl, val, sub, col_h) in enumerate(k_data):
    c = kpi_tbl.cell(0, idx)
    c.width = Inches(1.675)
    set_cell_bg(c, col_h)
    set_cell_margins(c, top=110, bottom=110, left=100, right=100)
    p = c.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(lbl)
    r.font.size = Pt(7.5)
    r.font.bold = True
    r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    c2 = kpi_tbl.cell(1, idx)
    c2.width = Inches(1.675)
    set_cell_bg(c2, LIGHT_HEX)
    set_cell_margins(c2, top=120, bottom=120, left=100, right=100)
    p2 = c2.paragraphs[0]
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p2.paragraph_format.space_after = Pt(2)
    r2 = p2.add_run(val)
    r2.font.size = Pt(14)
    r2.font.bold = True
    r2.font.color.rgb = NAVY_RGB
    p3 = c2.add_paragraph()
    p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p3.paragraph_format.space_after = Pt(0)
    r3 = p3.add_run(sub)
    r3.font.size = Pt(8)
    r3.font.bold = True
    r3.font.color.rgb = SLATE_RGB

for _ in range(4):
    doc.add_paragraph()

# Ficha de emisión para Jefatura
meta_tbl = doc.add_table(rows=5, cols=2)
meta_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
meta_tbl.autofit = False
meta_rows = [
    ('Dirigido a:', 'Dirección y Subdirección Médica / Jefatura de Unidad de Imagenología · Hospital de Villarrica'),
    ('Elaborado por:', 'Unidad de Control de Gestión · Hospital de Villarrica (SSASUR)'),
    ('Fuentes de Información:', 'Registros Clínicos Electrónicos y Formularios de Producción REDCap Institucional (RX, TAC, Ecografía, Mamografía)'),
    ('Período Analizado:', '01 de enero de 2025 al 27 de noviembre de 2026 (comparativo interanual Ene–Nov 2025 vs. Ene–Nov 2026)'),
    ('Fecha de Emisión:', '29 de noviembre de 2026'),
]
for i, (k, v) in enumerate(meta_rows):
    c0, c1 = meta_tbl.cell(i, 0), meta_tbl.cell(i, 1)
    c0.width, c1.width = Inches(1.8), Inches(4.9)
    set_cell_bg(c0, LIGHT_HEX); set_cell_bg(c1, 'FFFFFF')
    set_cell_margins(c0, 70, 70, 100, 100); set_cell_margins(c1, 70, 70, 100, 100)
    p0 = c0.paragraphs[0]; p0.paragraph_format.space_after = Pt(0)
    r0 = p0.add_run(k); r0.bold = True; r0.font.size = Pt(9); r0.font.color.rgb = NAVY_RGB
    p1 = c1.paragraphs[0]; p1.paragraph_format.space_after = Pt(0)
    r1 = p1.add_run(v); r1.font.size = Pt(9); r1.font.color.rgb = DARK_RGB
set_table_borders(meta_tbl)

doc.add_page_break()

# ═══ TABLA DE CONTENIDOS ════════════════════════════════════════════════════
add_h1(doc, 'Tabla de Contenidos')
add_body(doc, 'Este documento presenta la evaluación consolidada y desagregada de la producción de Imagenología del Hospital de Villarrica entre enero de 2025 y noviembre de 2026. (En Microsoft Word puede hacer clic derecho → "Actualizar campos" para refrescar la numeración automática).')
p_toc = doc.add_paragraph()
add_toc_field(p_toc)

# Índice visual estructurado (respaldo legible inmediato)
toc_items = [
    ('1.', 'Principales Insights y Resumen Ejecutivo'),
    ('2.', 'Consolidado Global de Producción en Imagenología (2025–2026)'),
    ('2.1', '   Comparativo Anual y Acumulado Enero–Noviembre (2025 vs. 2026)'),
    ('2.2', '   Evolución e Incremento de Producción Mes a Mes'),
    ('3.', 'Análisis Detallado por Unidad / Nivel de Producción'),
    ('3.1', '   Radiología Convencional (RX)'),
    ('3.2', '   Tomografía Axial Computarizada (TAC / Scanner)'),
    ('3.3', '   Ultrasonografía / Ecografía'),
    ('3.4', '   Mamografía (Incluye BI-RADS, Convenios e Inasistencia NSP)'),
    ('4.', 'Análisis Transversal por Dimensiones de Gestión'),
    ('4.1', '   Demanda por Procedencia Clínica (Urgencia, Atención Abierta y Cerrada)'),
    ('4.2', '   Modalidad de Resolución (Institucional vs. Convenios y Operativos)'),
    ('4.3', '   Territorio y Red de Establecimientos Derivadores'),
    ('4.4', '   Perfil Demográfico, Previsional y Equipos Informantes'),
    ('5.', 'Conclusiones y Recomendaciones Estratégicas para Jefatura'),
]
add_styled_table(doc, ['Sección', 'Contenido del Informe'], toc_items, col_widths=[0.9, 5.8])

doc.add_page_break()

# ═══ 1. PRINCIPALES INSIGHTS Y RESUMEN EJECUTIVO ════════════════════════════
add_h1(doc, '1. Principales Insights y Resumen Ejecutivo')

delta_glob = GLOB_EX_26_YTD - GLOB_EX_25_YTD
add_body(
    doc,
    f'Entre enero de 2025 y el 27 de noviembre de 2026, el Servicio de Imagenología del Hospital de Villarrica ejecutó un total acumulado de '
    f'{fmt(GLOB_EX_25_FULL + GLOB_EX_26_YTD)} prestaciones diagnósticas efectivas (sobre {fmt(GLOB_AT_25_FULL + GLOB_AT_26_YTD)} atenciones realizadas con estado "Se presentó"). '
    f'Al comparar períodos homólogos (Enero–Noviembre 2025 vs. Enero–Noviembre 2026), la producción pasó de {fmt(GLOB_EX_25_YTD)} a {fmt(GLOB_EX_26_YTD)} exámenes, '
    f'lo que representa una variación interanual de {fmt_delta_pct(GLOB_EX_26_YTD, GLOB_EX_25_YTD)} ({delta_glob:+,} prestaciones).'.replace(',', '.')
)

# Calcular mejores y peores meses y hallazgos dinámicos
m_25_list = [GLOB_BY_YM_EX[f'2025-{m:02d}'] for m in range(1, 12)]
m_26_list = [GLOB_BY_YM_EX[f'2026-{m:02d}'] for m in range(1, 12)]
best_m26_idx = int(np.argmax(m_26_list)) + 1
best_yoy_idx = int(np.argmax([(m_26_list[i] - m_25_list[i]) / m_25_list[i] for i in range(11)])) + 1
best_yoy_pct = (m_26_list[best_yoy_idx - 1] - m_25_list[best_yoy_idx - 1]) / m_25_list[best_yoy_idx - 1] * 100

rx_st, tac_st, eco_st, mamo_st = STATS['Radiología'], STATS['TAC (Scanner)'], STATS['Ecografía'], STATS['Mamografía']
mamo_cit_26 = mamo_st['at_26_ytd'] + mamo_st['nsp_26_ytd']
mamo_nsp_pct_26 = mamo_st['nsp_26_ytd'] / mamo_cit_26 * 100 if mamo_cit_26 else 0
mamo_cit_25 = mamo_st['at_25_ytd'] + mamo_st['nsp_25_ytd']
mamo_nsp_pct_25 = mamo_st['nsp_25_ytd'] / mamo_cit_25 * 100 if mamo_cit_25 else 0

insights_bullets = [
    ('1. Crecimiento sostenido en el volumen global: ',
     f'En el acumulado Ene–Nov 2026 se realizaron {fmt(GLOB_EX_26_YTD)} prestaciones frente a {fmt(GLOB_EX_25_YTD)} en igual lapso de 2025 '
     f'({fmt_delta_pct(GLOB_EX_26_YTD, GLOB_EX_25_YTD)}), con promedio mensual pasando de {fmt(np.mean(m_25_list))} a {fmt(np.mean(m_26_list))} exámenes/mes.'),
    ('2. Motor de expansión por unidad: ',
     f'Radiología ({fmt_delta_pct(rx_st["ex_26_ytd"], rx_st["ex_25_ytd"])}), TAC ({fmt_delta_pct(tac_st["ex_26_ytd"], tac_st["ex_25_ytd"])}), '
     f'Ecografía ({fmt_delta_pct(eco_st["ex_26_ytd"], eco_st["ex_25_ytd"])}) y Mamografía ({fmt_delta_pct(mamo_st["ex_26_ytd"], mamo_st["ex_25_ytd"])}) '
     f'muestran el desempeño diferencial entre modalidades de alta complejidad, apoyo de urgencia y tamizaje ambulatorio.'),
    ('3. Pico productivo 2026 y mayor salto interanual: ',
     f'El mes de mayor volumen en 2026 fue {MESES_FULL[best_m26_idx]} con {fmt(m_26_list[best_m26_idx-1])} prestaciones; '
     f'mientras que el mayor incremento porcentual interanual respecto a 2025 ocurrió en {MESES_FULL[best_yoy_idx]} (+{fmt_f(best_yoy_pct, 1)}%).'),
    ('4. Fuerte presión desde Urgencia en RX y TAC: ',
     f'Urgencia concentra el {fmt_f((rx_st["proc"][1]["Urgencia"] / max(1, sum(rx_st["proc"][1].values())))*100, 1)}% de las prestaciones de Radiología '
     f'y el {fmt_f((tac_st["proc"][1]["Urgencia"] / max(1, sum(tac_st["proc"][1].values())))*100, 1)}% de los exámenes de TAC en 2026, consolidando al servicio como soporte crítico de la urgencia hospitalaria.'),
    ('5. Brecha crítica de inasistencia (NSP) en Mamografía: ',
     f'Mientras RX, TAC y Ecografía registran inasistencias marginales (<0,2%), Mamografía acumula {fmt(mamo_st["nsp_26_ytd"])} citas "No se presentó" en Ene–Nov 2026 '
     f'({fmt_f(mamo_nsp_pct_26, 1)}% de NSP frente a {fmt_f(mamo_nsp_pct_25, 1)}% en Ene–Nov 2025), lo que representa el principal foco de pérdida de capacidad instalada.'),
    ('6. Rol de Convenios y Operativos en la resolutividad: ',
     f'En Mamografía, el {fmt_f((mamo_st["mod"][1]["Convenio"] / max(1, sum(mamo_st["mod"][1].values())))*100, 1)}% de la producción 2026 se resuelve vía Convenio; '
     f'en Ecografía destacan los Operativos Radiológicos ({fmt(eco_st["mod"][1]["Operativo Radiológico"])} exámenes en 2026) como complemento a la oferta institucional.'),
]
add_callout(doc, 'HALLAZGOS CLAVE PARA LA TOMA DE DECISIONES (2025 – NOV 2026)', insights_bullets, accent_hex=TEAL_HEX, bg_hex='F0FDFA')

# ═══ 2. CONSOLIDADO GLOBAL DE PRODUCCIÓN ════════════════════════════════════
add_h1(doc, '2. Consolidado Global de Producción en Imagenología (2025–2026)')
add_h2(doc, '2.1 Comparativo Anual y Acumulado Enero–Noviembre (2025 vs. 2026)')

add_body(
    doc,
    'La siguiente tabla consolida la producción efectiva (atenciones "Se presentó" y total de exámenes/prestaciones desagregadas) '
    'para las cuatro unidades de Imagenología, comparando el año completo 2025, el período homologado Ene–Nov 2025 y el acumulado Ene–Nov 2026:'
)

summary_rows = []
for u in UNITS:
    st = STATS[u['unit']]
    diff = st['ex_26_ytd'] - st['ex_25_ytd']
    share_26 = st['ex_26_ytd'] / GLOB_EX_26_YTD * 100 if GLOB_EX_26_YTD else 0
    summary_rows.append([
        u['unit'],
        fmt(st['ex_25_full']),
        fmt(st['ex_25_ytd']),
        fmt(st['ex_26_ytd']),
        f'{diff:+,}'.replace(',', '.'),
        fmt_delta_pct(st['ex_26_ytd'], st['ex_25_ytd']),
        fmt(st['at_26_ytd']),
        f'{fmt_f(share_26, 1)}%',
    ])
summary_rows.append([
    'TOTAL IMAGENOLOGÍA',
    fmt(GLOB_EX_25_FULL),
    fmt(GLOB_EX_25_YTD),
    fmt(GLOB_EX_26_YTD),
    f'{delta_glob:+,}'.replace(',', '.'),
    fmt_delta_pct(GLOB_EX_26_YTD, GLOB_EX_25_YTD),
    fmt(GLOB_AT_26_YTD),
    '100,0%',
])

add_styled_table(
    doc,
    ['Unidad Diagnóstica', '2025 (Año)', '2025 (Ene–Nov)', '2026 (Ene–Nov)', 'Δ Abs.', 'Var. % YoY', 'Atenc. 2026', 'Part. 2026'],
    summary_rows,
    col_widths=[1.35, 0.78, 0.85, 0.85, 0.65, 0.75, 0.77, 0.70],
    right_align_cols={1, 2, 3, 4, 5, 6, 7},
    highlight_last_row=True
)

p_fig1 = doc.add_paragraph()
p_fig1.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig1.add_run().add_picture(str(fig1_path), width=Inches(6.6))
cap1 = doc.add_paragraph('Figura 1. Evolución mensual de prestaciones de Imagenología por unidad diagnóstica (Enero 2025 – Noviembre 2026).')
cap1.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap1.runs[0].font.size = Pt(8.5); cap1.runs[0].font.italic = True; cap1.runs[0].font.color.rgb = SLATE_RGB

p_fig7 = doc.add_paragraph()
p_fig7.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig7.add_run().add_picture(str(fig7_path), width=Inches(6.5))
cap7 = doc.add_paragraph('Figura 2. Producción acumulada Ene–Nov por unidad (2025 vs. 2026) y tasa de crecimiento interanual (% YoY).')
cap7.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap7.runs[0].font.size = Pt(8.5); cap7.runs[0].font.italic = True; cap7.runs[0].font.color.rgb = SLATE_RGB

add_h2(doc, '2.2 Evolución e Incremento de Producción Mes a Mes')
add_body(
    doc,
    'Para evaluar la dinámica mensual sin sesgo estacional, se contrasta cada mes de 2026 frente al mismo mes de 2025 (variación interanual YoY), '
    'junto con el cambio secuencial respecto del mes inmediatamente anterior (variación MoM en 2026). Cabe considerar que noviembre de 2026 incluye registros hasta el día 27.'
)

mom_rows = []
prev_26_val = None
for m in range(1, 13):
    ym25 = f'2025-{m:02d}'
    ym26 = f'2026-{m:02d}'
    rx25, tac25, eco25, mam25 = [STATS[u]['by_ym_ex'][ym25] for u in ['Radiología', 'TAC (Scanner)', 'Ecografía', 'Mamografía']]
    tot25 = GLOB_BY_YM_EX[ym25]
    if m <= 11:
        rx26, tac26, eco26, mam26 = [STATS[u]['by_ym_ex'][ym26] for u in ['Radiología', 'TAC (Scanner)', 'Ecografía', 'Mamografía']]
        tot26 = GLOB_BY_YM_EX[ym26]
        diff_yoy = tot26 - tot25
        pct_yoy = fmt_delta_pct(tot26, tot25)
        pct_mom = fmt_delta_pct(tot26, prev_26_val) if prev_26_val is not None else '—'
        prev_26_val = tot26
        mom_rows.append([
            MESES_FULL[m] + (' *' if m == 11 else ''),
            fmt(tot25), fmt(tot26),
            f'{diff_yoy:+,}'.replace(',', '.'), pct_yoy, pct_mom,
            f'{fmt(rx26)} / {fmt(tac26)} / {fmt(eco26)} / {fmt(mam26)}'
        ])
    else:
        mom_rows.append([MESES_FULL[m] + ' (2025)', fmt(tot25), '—', '—', '—', '—', f'{fmt(rx25)} / {fmt(tac25)} / {fmt(eco25)} / {fmt(mam25)} (2025)'])

add_styled_table(
    doc,
    ['Mes', 'Total 2025', 'Total 2026', 'Δ YoY', 'Var. % YoY', 'Var. % MoM (26)', 'Desglose 2026 (RX / TAC / ECO / MAM)'],
    mom_rows,
    col_widths=[0.98, 0.72, 0.72, 0.62, 0.75, 0.85, 2.06],
    right_align_cols={1, 2, 3, 4, 5}
)
note_p = doc.add_paragraph('* Nota: Noviembre de 2026 contempla datos acumulados hasta el 27-11-2026.')
note_p.runs[0].font.size = Pt(8); note_p.runs[0].font.italic = True; note_p.runs[0].font.color.rgb = SLATE_RGB

p_fig2 = doc.add_paragraph()
p_fig2.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig2.add_run().add_picture(str(fig2_path), width=Inches(6.5))
cap2 = doc.add_paragraph('Figura 2. Comparativo interanual mes a mes (Enero–Noviembre 2025 vs. 2026) y tasa de crecimiento mensual YoY.')
cap2.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap2.runs[0].font.size = Pt(8.5); cap2.runs[0].font.italic = True; cap2.runs[0].font.color.rgb = SLATE_RGB

doc.add_page_break()

# ═══ 3. ANÁLISIS DETALLADO POR UNIDAD / NIVEL DE PRODUCCIÓN ════════════════
add_h1(doc, '3. Análisis Detallado por Unidad / Nivel de Producción')

def add_unit_section(sec_num, u_name, chart_path, accent_hex, extra_notes=''):
    st = STATS[u_name]
    add_h2(doc, f'{sec_num} {u_name}')
    avg_25 = st['ex_25_ytd'] / 11.0
    avg_26 = st['ex_26_ytd'] / 11.0
    ex_per_at_26 = st['ex_26_ytd'] / max(1, st['at_26_ytd'])

    add_body(
        doc,
        f'Durante el año 2025 completo, {u_name} registró {fmt(st["ex_25_full"])} prestaciones ({fmt(st["at_25_full"])} atenciones). '
        f'En el período homologado Enero–Noviembre, la unidad pasó de {fmt(st["ex_25_ytd"])} exámenes en 2025 a {fmt(st["ex_26_ytd"])} en 2026 '
        f'({fmt_delta_pct(st["ex_26_ytd"], st["ex_25_ytd"])}), con un promedio mensual de {fmt(avg_26)} prestaciones/mes en 2026 '
        f'(vs. {fmt(avg_25)}/mes en 2025) y una razón de {fmt_f(ex_per_at_26, 2)} exámenes por paciente atendido. {extra_notes}'
    )

    # Tabla mensual de la unidad
    u_rows = []
    for m in range(1, 12):
        v25 = st['by_ym_ex'][f'2025-{m:02d}']
        v26 = st['by_ym_ex'][f'2026-{m:02d}']
        a26 = st['by_ym_at'][f'2026-{m:02d}']
        n26 = st['by_ym_nsp'][f'2026-{m:02d}']
        u_rows.append([
            MESES_ES[m], fmt(v25), fmt(v26), f'{v26-v25:+,}'.replace(',', '.'), fmt_delta_pct(v26, v25),
            fmt(a26), fmt(n26)
        ])
    u_rows.append([
        'Total Ene–Nov', fmt(st['ex_25_ytd']), fmt(st['ex_26_ytd']),
        f'{st["ex_26_ytd"]-st["ex_25_ytd"]:+,}'.replace(',', '.'),
        fmt_delta_pct(st['ex_26_ytd'], st['ex_25_ytd']),
        fmt(st['at_26_ytd']), fmt(st['nsp_26_ytd'])
    ])
    add_styled_table(
        doc,
        ['Mes', 'Prest. 2025', 'Prest. 2026', 'Δ YoY', 'Var. % YoY', 'Atenc. 2026', 'NSP 2026'],
        u_rows,
        col_widths=[1.05, 0.95, 0.95, 0.85, 0.95, 0.95, 0.85],
        right_align_cols={1, 2, 3, 4, 5, 6},
        highlight_last_row=True
    )

    # Top 8 exámenes de la unidad
    ex25, ex26 = st['exam']
    top_ex = (ex25 + ex26).most_common(8)
    if top_ex:
        tot_ex_26 = max(1, sum(ex26.values()))
        ex_rows = []
        for ex_name, _ in top_ex:
            c25, c26 = ex25[ex_name], ex26[ex_name]
            ex_rows.append([ex_name[:58], fmt(c25), fmt(c26), fmt_delta_pct(c26, c25), f'{fmt_f(c26/tot_ex_26*100, 1)}%'])
        add_styled_table(
            doc,
            [f'Top Prestaciones Específicas — {u_name}', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 26'],
            ex_rows,
            col_widths=[3.4, 0.85, 0.95, 0.75, 0.75],
            right_align_cols={1, 2, 3, 4}
        )

    p_c = doc.add_paragraph()
    p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_c.add_run().add_picture(str(chart_path), width=Inches(6.5))
    cap = doc.add_paragraph(f'Figura — {u_name}: comparativo mensual 2025 vs. 2026 y distribución operativa.')
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.runs[0].font.size = Pt(8.5); cap.runs[0].font.italic = True; cap.runs[0].font.color.rgb = SLATE_RGB

add_unit_section(
    '3.1', 'Radiología', fig3_path, BLUE_HEX,
    'Es la unidad de mayor volumen físico de prestaciones, caracterizada por múltiples proyecciones por paciente y alta demanda de Urgencia.'
)
add_unit_section(
    '3.2', 'TAC (Scanner)', fig4_path, TEAL_HEX,
    'Representa la mayor complejidad diagnóstica y resolutividad aguda del nodo lacustre, con fuerte tracción desde el Servicio de Urgencia.'
)
add_unit_section(
    '3.3', 'Ecografía', fig5_path, '7C3AED',
    'Su demanda proviene mayoritariamente de Atención Abierta (consultorios/especialidades), apoyada por operativos radiológicos para reducción de lista de espera.'
)

# Mamografía con bloque adicional de BI-RADS y NSP
add_unit_section(
    '3.4', 'Mamografía', fig6_path, AMBER_HEX,
    f'En Ene–Nov 2026 registra {fmt(mamo_st["nsp_26_ytd"])} inasistencias ("No se presentó", {fmt_f(mamo_nsp_pct_26, 1)}% sobre citas totales), '
    f'y una fuerte participación de convenios operativos para tamizaje mamario.'
)

# Tabla BI-RADS Mamografía
b25, b26 = mamo_st['birads']
birads_keys = sorted(set(b25.keys()) | set(b26.keys()))
tot_b26 = max(1, sum(b26.values()))
b_rows = [[k, fmt(b25[k]), fmt(b26[k]), fmt_delta_pct(b26[k], b25[k]), f'{fmt_f(b26[k]/tot_b26*100, 1)}%'] for k in birads_keys]
add_styled_table(
    doc,
    ['Categoría BI-RADS (Mamografía)', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 2026'],
    b_rows,
    col_widths=[2.7, 1.0, 1.1, 0.95, 0.95],
    right_align_cols={1, 2, 3, 4}
)

p_fig8 = doc.add_paragraph()
p_fig8.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig8.add_run().add_picture(str(fig8_path), width=Inches(6.5))
cap8 = doc.add_paragraph('Figura — Mamografía: evolución mensual de realizadas vs. inasistencias (NSP), tasa % NSP y distribución BI-RADS.')
cap8.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap8.runs[0].font.size = Pt(8.5); cap8.runs[0].font.italic = True; cap8.runs[0].font.color.rgb = SLATE_RGB

doc.add_page_break()

# ═══ 4. ANÁLISIS TRANSVERSAL POR DIMENSIONES DE GESTIÓN ════════════════════
add_h1(doc, '4. Análisis Transversal por Dimensiones de Gestión')

def agg_dimension(dim_key):
    c25, c26 = collections.Counter(), collections.Counter()
    for u in UNITS:
        d25, d26 = STATS[u['unit']][dim_key]
        c25.update(d25)
        c26.update(d26)
    return c25, c26

# 4.1 Procedencia Clínica
add_h2(doc, '4.1 Demanda por Procedencia Clínica (Urgencia, Atención Abierta y Cerrada)')
p25, p26 = agg_dimension('proc')
tot_p26 = max(1, sum(p26.values()))
proc_rows = []
for k in ['Urgencia', 'Atención Abierta', 'Atención Cerrada', 'Sin Informar']:
    if p25[k] or p26[k]:
        proc_rows.append([
            k, fmt(p25[k]), fmt(p26[k]), fmt_delta_pct(p26[k], p25[k]), f'{fmt_f(p26[k]/tot_p26*100, 1)}%',
            f'{fmt(rx_st["proc"][1][k])} / {fmt(tac_st["proc"][1][k])} / {fmt(eco_st["proc"][1][k])} / {fmt(mamo_st["proc"][1][k])}'
        ])
add_styled_table(
    doc,
    ['Procedencia Clínica', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 26', '2026 (RX / TAC / ECO / MAM)'],
    proc_rows,
    col_widths=[1.35, 0.8, 0.9, 0.7, 0.65, 2.3],
    right_align_cols={1, 2, 3, 4}
)
p_fig9 = doc.add_paragraph()
p_fig9.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig9.add_run().add_picture(str(fig9_path), width=Inches(6.5))
cap9 = doc.add_paragraph('Figura — Composición porcentual por procedencia clínica en cada unidad (2026) y volumen global 2025 vs. 2026.')
cap9.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap9.runs[0].font.size = Pt(8.5); cap9.runs[0].font.italic = True; cap9.runs[0].font.color.rgb = SLATE_RGB

# 4.2 Modalidad de Resolución
add_h2(doc, '4.2 Modalidad de Resolución (Institucional vs. Convenios y Operativos)')
m25, m26 = agg_dimension('mod')
tot_m26 = max(1, sum(m26.values()))
mod_rows = []
for k, _ in (m25 + m26).most_common():
    mod_rows.append([k, fmt(m25[k]), fmt(m26[k]), fmt_delta_pct(m26[k], m25[k]), f'{fmt_f(m26[k]/tot_m26*100, 1)}%'])
add_styled_table(
    doc,
    ['Modalidad de Atención', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 2026'],
    mod_rows,
    col_widths=[2.7, 1.0, 1.1, 0.95, 0.95],
    right_align_cols={1, 2, 3, 4}
)
p_fig10 = doc.add_paragraph()
p_fig10.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig10.add_run().add_picture(str(fig10_path), width=Inches(6.5))
cap10 = doc.add_paragraph('Figura — Producción por modalidad de atención y participación externa (Convenios / Operativos) por unidad en 2026.')
cap10.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap10.runs[0].font.size = Pt(8.5); cap10.runs[0].font.italic = True; cap10.runs[0].font.color.rgb = SLATE_RGB

# 4.3 Territorio y Red de Origen
add_h2(doc, '4.3 Territorio y Red de Establecimientos Derivadores')
com25, com26 = agg_dimension('com')
tot_c26 = max(1, sum(com26.values()))
com_rows = [[k, fmt(com25[k]), fmt(com26[k]), fmt_delta_pct(com26[k], com25[k]), f'{fmt_f(com26[k]/tot_c26*100, 1)}%']
            for k, _ in (com25 + com26).most_common(10)]
add_styled_table(
    doc,
    ['Comuna de Residencia (Top 10)', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 2026'],
    com_rows,
    col_widths=[2.7, 1.0, 1.1, 0.95, 0.95],
    right_align_cols={1, 2, 3, 4}
)

o25, o26 = agg_dimension('orig')
tot_o26 = max(1, sum(o26.values()))
orig_rows = [[k[:48], fmt(o25[k]), fmt(o26[k]), fmt_delta_pct(o26[k], o25[k]), f'{fmt_f(o26[k]/tot_o26*100, 1)}%']
             for k, _ in (o25 + o26).most_common(12)]
add_styled_table(
    doc,
    ['Establecimiento de Origen (Top 12)', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 2026'],
    orig_rows,
    col_widths=[3.1, 0.9, 1.0, 0.85, 0.85],
    right_align_cols={1, 2, 3, 4}
)
p_fig11 = doc.add_paragraph()
p_fig11.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig11.add_run().add_picture(str(fig11_path), width=Inches(6.5))
cap11 = doc.add_paragraph('Figura — Distribución territorial por comuna de residencia (Top 8) y establecimientos derivadores (Top 10).')
cap11.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap11.runs[0].font.size = Pt(8.5); cap11.runs[0].font.italic = True; cap11.runs[0].font.color.rgb = SLATE_RGB

# 4.4 Perfil Demográfico y Previsional
add_h2(doc, '4.4 Perfil Demográfico, Previsional y Profesionales Informantes')
pr25, pr26 = agg_dimension('prev')
tot_pr26 = max(1, sum(pr26.values()))
prev_rows = [[k, fmt(pr25[k]), fmt(pr26[k]), fmt_delta_pct(pr26[k], pr25[k]), f'{fmt_f(pr26[k]/tot_pr26*100, 1)}%']
             for k, _ in (pr25 + pr26).most_common(8)]
add_styled_table(
    doc,
    ['Previsión del Paciente (Top 8)', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 2026'],
    prev_rows,
    col_widths=[2.7, 1.0, 1.1, 0.95, 0.95],
    right_align_cols={1, 2, 3, 4}
)

ed25, ed26 = agg_dimension('edad')
tot_ed26 = max(1, sum(ed26.values()))
edad_rows = [[k, fmt(ed25[k]), fmt(ed26[k]), fmt_delta_pct(ed26[k], ed25[k]), f'{fmt_f(ed26[k]/tot_ed26*100, 1)}%']
             for k in ['< 15 años (Pediátrico)', '15 - 39 años (Joven)', '40 - 64 años (Adulto)', '65+ años (Adulto Mayor)', 'Sin Informar'] if ed25[k] or ed26[k]]
add_styled_table(
    doc,
    ['Grupo Etario', '2025 (Año)', '2026 (Ene–Nov)', 'Var. %', 'Part. 2026'],
    edad_rows,
    col_widths=[2.7, 1.0, 1.1, 0.95, 0.95],
    right_align_cols={1, 2, 3, 4}
)
p_fig12 = doc.add_paragraph()
p_fig12.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_fig12.add_run().add_picture(str(fig12_path), width=Inches(6.5))
cap12 = doc.add_paragraph('Figura — Perfil demográfico por grupo etario y distribución previsional de los pacientes atendidos (2025 vs. 2026).')
cap12.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap12.runs[0].font.size = Pt(8.5); cap12.runs[0].font.italic = True; cap12.runs[0].font.color.rgb = SLATE_RGB

# ═══ 5. CONCLUSIONES Y RECOMENDACIONES PARA JEFATURA ════════════════════════
add_h1(doc, '5. Conclusiones y Recomendaciones Estratégicas para Jefatura')

conclusions = [
    ('Consolidación de la capacidad resolutiva del Nodo Lacustre: ',
     f'La red de Imagenología mantiene un volumen cercano a los {fmt(GLOB_EX_26_YTD)} exámenes en lo que va de 2026 ({fmt_delta_pct(GLOB_EX_26_YTD, GLOB_EX_25_YTD)} YoY), '
     'absorbiendo tanto la alta presión de Urgencia (RX y TAC) como la demanda ambulatoria de la red APS (Villarrica, Pucón, Loncoche y Curarrehue).'),
    ('Gestión prioritaria del NSP en Mamografía: ',
     f'Con {fmt(mamo_st["nsp_26_ytd"])} inasistencias registradas en 2026 ({fmt_f(mamo_nsp_pct_26, 1)}% de las citas), se recomienda implementar confirmación activa 48–72 horas antes de la cita '
     'y sobreagendamiento controlado en cupos de tamizaje, liberando capacidad sin costo adicional de equipamiento.'),
    ('Planificación de demanda de Urgencia y Hospitalizados: ',
     'Dado el peso estructural de Urgencia en TAC y Radiología, la programación de turnos y contratos de radiólogos/tecnólogos médicos debe proteger los horarios de mayor flujo agudo '
     'sin descuidar la agenda ambulatoria de Ecografía.'),
    ('Seguimiento continuo de Convenios y Operativos: ',
     'Mantener el monitoreo mensual de la proporción Institucional vs. Convenio/Operativo permite anticipar necesidades presupuestarias y asegurar continuidad de resolución en lista de espera diagnóstica.'),
]
add_callout(doc, 'CONCLUSIONES Y LÍNEAS DE ACCIÓN SUGERIDAS', conclusions, accent_hex=NAVY_HEX, bg_hex=LIGHT_HEX)

try:
    doc.save(OUT_DOCX)
    print('DOCX generado exitosamente en:', OUT_DOCX)
except PermissionError:
    alt_out = ROOT / 'Reporte_Imagenologia_Produccion_2025_2026_HVillarrica_v2.docx'
    doc.save(alt_out)
    print('DOCX (archivo original abierto en Word) guardado en:', alt_out)
