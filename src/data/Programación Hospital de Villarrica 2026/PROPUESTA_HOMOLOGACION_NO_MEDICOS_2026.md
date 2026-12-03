# Propuesta de Homologación — Evaluación de Programación de Profesionales No Médicos 2026

Esta propuesta cruza el **1° Semestre** (`Reprogramación 19-03-2026 (2).xlsx`), el **2° Semestre** (`Programacion.RRHH.230626.xlsx`), el catálogo guía RCE (`Tablas de actividad RCE 2026/Profesionales No Medicos RCE.json`) y la producción **RUP APS 2026 (`SE PRESENTO`)** (`public/data/profesionales_aps_cached.json.gz`).  
El detalle íntegro clave a clave (4 hojas) se encuentra en **`Propuesta_Homologacion_No_Medicos_2026.xlsx`** (en esta misma carpeta) y se regenera con `scripts/build_propuesta_homologacion_no_medicos.py`.

---

## 1. Reglas Metodológicas Acordadas

1. **Consolidación Anual por RUT:** Se integran `1 Sem` + `2 Sem` por `RUTSDV` y `Id_Actividad` de la hoja `Programación No Medica`, calculando automáticamente la meta S1, S2 y **Total Anual 2026** por profesional y profesión.
2. **Homologación Integral RUP APS → Programación:** Se homologan **todas las claves reales de RUP APS 2026** al lenguaje de actividades programadas (no restringido al subconjunto `agrupacion_id: 204` del catálogo RCE). El catálogo `Profesionales No Medicos RCE` se conserva como **guía de registro** para tooltips y orientaciones a usuarios.
3. **Granularidad por Subactividad:** Cada fila de subactividad en RUP APS cuenta como **1 ejecución** (un paciente con 3 subactividades contabiliza las 3 subactividades respectivamente).
4. **Filtro Modalidad Compra de Servicio / No Institucional:** Se segrega automáticamente por nombre de `policlinico` (`COMPRA`, `LICITACION`, `RELE`, `CONVENIO`, `OPERATIVO`, excluyendo `RESOLUTIVIDAD`/`PRIVADO`), replicando el toggle del panel médico. Actualmente aísla `TECNOLOGO MEDICO OFTALMOLOGIA COMPRA DE SERVICIO` (**55 ejec.**).
5. **Actividades de Otras Fuentes:** Procesos sin trazabilidad en RUP APS (Laboratorio Clínico, Imagenología TM, Urgencia/Triage, Hospitalizado/CUDYR) quedan inicialmente señalizados como **"No mide por RUP APS"** para conectar sus fuentes específicas en una etapa posterior.

---

## 2. Resumen de Cobertura por Profesión (RUP APS 2026 `SE PRESENTO`)

De **72.038** registros institucionales 2026 pertenecientes a RUTs programados:
- **Homologados a actividades de programación:** **71.124** (**98,7%**)
- **Medicina Complementaria (`No dispone de actividades de programación`):** **722** (**1,0%**)
- **Pendiente de revisión:** **192** (**0,3%**) → **99,7% explicado**

| Profesión | RUTs Prog. (S1+S2) | RUTs en RUP APS | Meta S1 (`RR=R`) | Meta S2 (`RR=R`) | Meta Anual (`RR=R`) | RUP APS Total | RUP APS Inst. (Prog.) | Compras Serv. | Homologadas | Med. Comp. | Revisar | % Cobertura |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Asistente Social** | 20 | 17 | 2.607 | 4.356 | 6.963 | 10.478 | 9.029 | 0 | 8.979 | 0 | 50 | **99,4%** |
| **Enfermero(a)** | 176 | 31 | 70.592 | 49.550 | 120.142 | 18.618 | 12.124 | 0 | 12.061 | 13 | 50 | **99,6%** |
| **Fonoaudiólogo(a)** | 6 | 3 | 1.884 | 622 | 2.506 | 2.527 | 508 | 0 | 508 | 0 | 0 | **100,0%** |
| **Kinesiólogo(a)** | 35 | 7 | 9.413 | 11.550 | 20.963 | 29.004 | 24.237 | 0 | 24.209 | 0 | 28 | **99,9%** |
| **Matrón(a)** | 43 | 11 | 15.062 | 10.938 | 26.000 | 8.280 | 6.980 | 0 | 6.965 | 0 | 15 | **99,8%** |
| **Nutricionista** | 12 | 4 | 391 | 2.441 | 2.832 | 2.181 | 1.914 | 0 | 1.914 | 0 | 0 | **100,0%** |
| **Psicólogo(a) Clínica** | 23 | 20 | 7.091 | 4.542 | 11.633 | 9.513 | 7.894 | 0 | 7.503 | 358 | 33 | **99,6%** |
| **Químico(a)-Farmacéutico(a)** | 7 | 6 | 792 | 543 | 1.335 | 336 | 326 | 0 | 326 | 0 | 0 | **100,0%** |
| **Tecnólogo(a) Médico(a)** | 38 | 5 | 506.952 | 411.566 | 918.518 | 2.468 | 1.564 | 55 | 1.564 | 0 | 0 | **100,0%** |
| **Terapeuta Ocupacional** | 12 | 11 | 2.625 | 1.911 | 4.536 | 8.403 | 7.462 | 0 | 7.095 | 351 | 16 | **99,8%** |
| **Total** | **372*** | **115** | **617.409** | **498.019** | **1.115.428** | **91.808** | **72.038** | **55** | **71.124** | **722** | **192** | **99,7%** |

*\*366 RUTs únicos globales (6 profesionales figuran con horas en más de un estamento/agrupación).*

---

## 3. Decisiones Pendientes (para retomar con el Excel depurado)

| # | Estamento / Tema | Situación Detectada en 2026 | Propuesta Recomendada |
|---|---|---|---|
| **1** | **Enfermería — Curaciones y Educación desde `prestaciones`** | En `CONSULTA DE ENFERMERIA` (`5.791`) vienen registradas dentro de `prestaciones`: **787 curaciones** (`#219`/`#220`), **649 educaciones individuales** (`#15`) y **456 consejerías** (`#25`). | Evaluar `#2 Consulta Enfermería` por clave principal **y además** contabilizar `#219/#220` Curaciones y `#15` Educación Individual desde `prestaciones` cuando el profesional las tenga programadas (o mantener todo solo bajo `#2`). |
| **2** | **Químico Farmacéutico — Agrupación Atención Farmacéutica** | En programación existen 4 metas separadas (`#201` Conciliación, `#202` Educación, `#204` Revisión, `#206` Seguimiento), pero en RUP APS solo se registra `ATENCION FARMACEUTICA \| ATENCION ABIERTA/CERRADA` (`300`). | Consolidar `#201 + #202 + #204 + #206` en una **fila resumen desplegable** *"Atención Farmacéutica (Resumen)"* comparando la suma de metas contra el total ejecutado. |
| **3** | **Rehabilitación (Kine, TO, Fono) — Educación `#15` vs `#31`** | Registran `EDUCACION A USUARIO/A, CUIDADOR/A Y/O FAMILIA` (**3.177** Kine, **668** TO, **65** Fono), pero solo 1 kinesiólogo tiene programada `#15 Educación Individual`. | **Opción A:** Si el profesional programó `#15`, imputar a `#15`; si no, sumarla a `#31 Sesiones de Rehabilitación PRESENCIAL`. **Opción B:** Dejarla siempre como `[#15] Educación Individual`. |
| **4** | **Salud Mental — Unificación `#211` (S2) y `#256` (S1)** | En S1 figura `#256 Consulta Control Presencial (SM)` y en S2 `#211 Consulta Control Salud Mental`, pero ambas se miden con `SALUD MENTAL ESPECIALIDAD \| CONTROL SALUD MENTAL ESPECIALIDAD`. | Agrupar `#211` y `#256` en una **sola fila resumen desplegable** cuando coexisten en el año para el mismo profesional, evitando doble conteo. |
| **5** | **Filtro Compras de Servicio y Remanentes (`0,3%`)** | Policlínicos con `COMPRA`, `LICITACION`, `RELE`, `CONVENIO`, `OPERATIVO` (aísla `55` ejec. de TM Oftalmología). Además, `47` fallecimientos Paliativos y `19` consultorías SM en `REVISAR`. | Confirmar filtro Compras de Servicio, marcar *Fallecimientos Paliativos* como egreso administrativo sin meta programable y homologar *Consultorías SM* a `#105/#106`. |

---

## 4. Próximos Pasos al Retomar

1. Incorporar las correcciones del Excel depurado (`Propuesta_Homologacion_No_Medicos_2026.xlsx`) y las respuestas a las 5 decisiones.
2. Crear `scripts/update_programacion_profesionales_2026.py` para regenerar `programacionProfesionales` en `src/data/programacionVillarrica2026.js` consolidando **S1 + S2 + Total Anual**, incorporando **RUT** (`rut`) y glosas guía del catálogo RCE No Médicos.
3. Construir `src/components/EvaluacionProgramacionProfesionales.jsx` e integrarlo como pestaña en `src/components/ProgramacionProfesionalesDashboard.jsx` (con cumplimiento por profesión y profesional, subactividades, filtro Compras de Servicio, actividades no programadas con `[#id]` equivalente y `GlosaTooltip` guía de registro).
4. Validar localmente con `npm run build` y prueba visual en localhost antes de desplegar.
