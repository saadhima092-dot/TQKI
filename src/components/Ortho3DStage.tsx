"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { motion } from "framer-motion";

export type OrthoModelMode = "knee" | "spine";
type ViewMode = "full" | "focus" | "xray";

type KneePartKey =
  | "femur"
  | "tibia"
  | "fibula"
  | "patella"
  | "cartilage"
  | "meniscus"
  | "acl"
  | "pcl"
  | "collateral";

type SpinePartKey =
  | "lumbar"
  | "disc"
  | "hernia"
  | "nerves"
  | "facets"
  | "spinous";

type AnatomyPartKey = KneePartKey | SpinePartKey;

interface AnatomyDetail {
  tag: string;
  title: string;
  en: string;
  desc: string;
  clinical: string;
  camPos: {
    theta: number;
    phi: number;
    radius: number;
    targetY: number;
  };
}

interface HotspotItem {
  key: AnatomyPartKey;
  label: string;
  pos: [number, number, number];
  dotClass: string;
  herniaOnly?: boolean;
}

const KNEE_INFO: Record<KneePartKey, AnatomyDetail> = {
  femur: {
    tag: "العظام الرئيسية",
    title: "عظم الفخذ (اللقمتان الفخذيتان)",
    en: "Distal Femur & Condyles",
    desc: "أكبر وأقوى عظم في جسم الإنسان، ينتهي بلقمتين (إنسية ووحشية) ملساوين تتحركان بانسيابية فوق هضبة الظنبوب لتشكيل مفصل الركبة.",
    clinical:
      "كسور أسفل الفخذ، نخر العظم اللاوعائي، وتآكل السطح المفصلي في حالات الخشونة المتقدمة.",
    camPos: { theta: 0.35, phi: 1.42, radius: 10.6, targetY: 1.4 },
  },
  tibia: {
    tag: "العظام الرئيسية",
    title: "عظم الظنبوب (القصبة)",
    en: "Proximal Tibia & Tibial Plateau",
    desc: "العظم الحامل الرئيسي لوزن الجسم في الساق، يعلوه سطح عريض يُعرف بهضبة الظنبوب تستقر عليه الغضاريف الهلالية.",
    clinical:
      "كسور هضبة الظنبوب، التهاب أحدوبة الظنبوب (أوزغود شلاتر) لدى الرياضيين واليافعين.",
    camPos: { theta: -0.3, phi: 1.56, radius: 10.6, targetY: -1.7 },
  },
  fibula: {
    tag: "العظام الجانبية",
    title: "عظم الشظية (رأس الشظية)",
    en: "Fibula & Fibular Head",
    desc: "عظم جانبي رفيع يقع في الجهة الوحشية للركبة، يعمل كنقطة ارتكاز أساسية للرباط الجانبي الوحشي (LCL) ووتر العضلة ذات الرأسين الفخذية.",
    clinical:
      "التواءات المفصل الظنبوبي الشظوي القريب وحماية العصب الشظوي المشترك المار بجانبه.",
    camPos: { theta: 1.15, phi: 1.52, radius: 9.8, targetY: -1.5 },
  },
  patella: {
    tag: "العظم السمسماني",
    title: "الرضفة (صابونة الركبة)",
    en: "Patella & Patellar Tendon",
    desc: "عظم مثلث الشكل يحمي المفصل من الأمام ويعمل كبكرة ميكانيكية تزيد من كفاءة العضلة رباعية الرؤوس عند فرد الركبة.",
    clinical:
      "تليّن غضروف الرضفة، خلع الرضفة المتكرر، والتهاب الوتر الرضفي (ركبة القافز).",
    camPos: { theta: 0.45, phi: 1.48, radius: 9.2, targetY: 0.65 },
  },
  cartilage: {
    tag: "النسيج المفصلي",
    title: "الغضروف المفصلي الزجاجي",
    en: "Hyaline Articular Cartilage",
    desc: "طبقة بيضاء لؤلؤية فائقة النعومة تغطي نهايتي الفخذ والظنبوب والوجه الخلفي للرضفة لتقليل الاحتكاك أثناء الحركة إلى الحد الأدنى.",
    clinical:
      "خشونة مفصل الركبة (Osteoarthritis) وتآكل الغضروف الناتج عن التقدم بالعمر أو الإصابات.",
    camPos: { theta: 0.18, phi: 1.46, radius: 8.8, targetY: 0.3 },
  },
  meniscus: {
    tag: "ممتص الصدمات",
    title: "الغضروفان الهلاليان (الإنسي والوحشي)",
    en: "Medial & Lateral Menisci",
    desc: "وسادتان ليفيتان على شكل حرف C و O تستقران بين الفخذ والظنبوب لامتصاص الصدمات وتوزيع وزن الجسم وتثبيت المفصل.",
    clinical:
      "تمزق الغضروف الهلالي (خاصة الإنسي) نتيجة الالتواء المفاجئ، ويُعالج غالباً بالمنظار المفصلي.",
    camPos: { theta: 0.28, phi: 1.32, radius: 7.8, targetY: -0.3 },
  },
  acl: {
    tag: "ثبات المفصل",
    title: "الرباط الصليبي الأمامي",
    en: "Anterior Cruciate Ligament (ACL)",
    desc: "رباط ليفي قوي يمتد بشكل مائل داخل مركز الركبة، يمنع انزلاق عظم الظنبوب للأمام ويحافظ على الثبات الدوراني للمفصل.",
    clinical:
      "من أكثر الإصابات الرياضية شيوعاً (كرة القدم والتزلج)، ويحتاج في حالات التمزق الكامل إلى إعادة بناء بالمنظار.",
    camPos: { theta: 0.18, phi: 1.48, radius: 7.5, targetY: 0.0 },
  },
  pcl: {
    tag: "ثبات المفصل",
    title: "الرباط الصليبي الخلفي",
    en: "Posterior Cruciate Ligament (PCL)",
    desc: "أسمك وأقوى من الرباط الأمامي، يتقاطع معه على شكل حرف X ويمنع انزلاق عظم الظنبوب إلى الخلف.",
    clinical:
      "إصابات الصدمات المباشرة لمقدمة الركبة المثنية (مثل حوادث السير أو السقوط القوي على الركبة).",
    camPos: { theta: Math.PI - 0.35, phi: 1.48, radius: 7.8, targetY: 0.0 },
  },
  collateral: {
    tag: "الأربطة الجانبية",
    title: "الأربطة الجانبية (الإنسي MCL والوحشي LCL)",
    en: "Medial & Lateral Collateral Ligaments",
    desc: "أربطة قوية على جانبي الركبة تمنع انحراف المفصل بشكل مفرط نحو الداخل أو الخارج وتؤمن الاستقرار الجانبي.",
    clinical:
      "التواءات الركبة الجانبية (الدرجة الأولى إلى الثالثة) الناتجة عن الضربات الجانبية المباشرة.",
    camPos: { theta: -0.95, phi: 1.5, radius: 9.2, targetY: -0.1 },
  },
};

const SPINE_INFO: Record<SpinePartKey, AnatomyDetail> = {
  lumbar: {
    tag: "العمود الفقري القطني",
    title: "الفقرات القطنية (L1 – L5)",
    en: "Lumbar Vertebrae (L1–L5) & S1 Base",
    desc: "خمس فقرات عظمية قوية تتحمل الجزء الأكبر من وزن الجزء العلوي للجسم وتأخذ انحناءً طبيعياً للداخل يُعرف بالقعس القطني (Lumbar Lordosis).",
    clinical:
      "آلام أسفل الظهر المزمنة، انزلاق الفقار (Spondylolisthesis)، وهشاشة العظام أو الكسور الانضغاطية.",
    camPos: { theta: 1.05, phi: 1.48, radius: 15.2, targetY: -0.3 },
  },
  disc: {
    tag: "ممتص الصدمات",
    title: "الأقراص بين الفقرات (الديسك)",
    en: "Intervertebral Discs (Annulus & Nucleus)",
    desc: "وسائد غضروفية مرنة تتكون من حلقة ليفية خارجية متينة ونواة هلامية داخلية، تمنح العمود الفقري مرونته وتمتص الصدمات أثناء المشي والحمل.",
    clinical:
      "جفاف وتآكل الأقراص الغضروفية (Degenerative Disc Disease) وتناقص المسافة بين الفقرات.",
    camPos: { theta: 0.65, phi: 1.45, radius: 9.2, targetY: -0.2 },
  },
  hernia: {
    tag: "محاكاة مرضية شائعة",
    title: "الانزلاق الغضروفي القطني (L4–L5)",
    en: "Lumbar Disc Herniation (L4–L5)",
    desc: "بروز جزء من النواة اللبية عبر ضعف في الحلقة الليفية الخلفية الجانبية للقرص، مما يؤدي إلى الضغط المباشر على جذر العصب الخارج من القناة الشوكية.",
    clinical:
      "عرق النسا (Sciatica)، ألم يمتد من أسفل الظهر إلى الساق مع تنميل أو ضعف عضلي، ويُعالج تحفظياً أو بالجراحة المجهرية/المنظار.",
    camPos: { theta: 2.25, phi: 1.44, radius: 8.2, targetY: -1.15 },
  },
  nerves: {
    tag: "الجهاز العصبي الشوكي",
    title: "الكيس السحائي وجذور الأعصاب الشوكية",
    en: "Cauda Equina & Exiting Nerve Roots",
    desc: "حزمة الأعصاب التي تمر داخل القناة الشوكية وتتفرع منها جذور عصبية مزدوجة تخرج عبر الثقوب بين الفقرات لتغذية الحوض والساقين.",
    clinical:
      "ضيق القناة الشوكية (Spinal Stenosis) والتهاب أو انضغاط جذور الأعصاب القطنية والعجزية.",
    camPos: { theta: 1.92, phi: 1.46, radius: 8.8, targetY: -0.35 },
  },
  facets: {
    tag: "استقرار الحركة",
    title: "المفاصل الوجيهية الخلفية",
    en: "Zygapophyseal (Facet) Joints",
    desc: "مفاصل زلالية صغيرة مكسوة بغضروف مفصلي تربط كل فقرة بالفقرتين المجاورتين، وتوجه حركة الانحناء وتمنع الالتواء الزائد.",
    clinical:
      "خشونة والتهاب المفاصل الوجيهية، وهي سبب شائع لألم أسفل الظهر الذي يزداد عند الوقوف الطويل أو الانحناء للخلف.",
    camPos: { theta: 2.38, phi: 1.46, radius: 9.0, targetY: 0.15 },
  },
  spinous: {
    tag: "القوس الفقري الخلفي",
    title: "الناتئ الشوكي والنواتئ المستعرضة",
    en: "Spinous & Transverse Processes",
    desc: "نتوءات عظمية خلفية وجانبية تعمل كنقاط ارتكاز قوية لعضلات الظهر العميقة والأربطة الشوكية التي تثبّت العمود الفقري.",
    clinical:
      "شد العضلات والأربطة المحيطة بالفقرات، ويُعد الناتئ الشوكي العلامة التشريحية التي يتحسسها الطبيب عند فحص الظهر.",
    camPos: { theta: 2.68, phi: 1.44, radius: 9.8, targetY: 0.2 },
  },
};

const ALL_ANATOMY_INFO: Record<AnatomyPartKey, AnatomyDetail> = {
  ...KNEE_INFO,
  ...SPINE_INFO,
};

const KNEE_HOTSPOTS: HotspotItem[] = [
  { key: "acl", label: "ACL", pos: [0.14, -0.05, 0.18], dotClass: "bg-[#14B8A6]" },
  { key: "meniscus", label: "الغضروف الهلالي", pos: [-1.18, -0.48, 0.42], dotClass: "bg-[#14B8A6]" },
  { key: "patella", label: "الرضفة", pos: [0.0, 0.92, 1.56], dotClass: "bg-[#14B8A6]" },
  { key: "cartilage", label: "الغضروف المفصلي", pos: [1.02, 0.44, 0.72], dotClass: "bg-[#14B8A6]" },
  { key: "collateral", label: "MCL", pos: [-1.58, 0.16, -0.04], dotClass: "bg-[#14B8A6]" },
];

const SPINE_HOTSPOTS: HotspotItem[] = [
  { key: "lumbar", label: "فقرة L2", pos: [0.4, 1.55, 0.85], dotClass: "bg-[#14B8A6]" },
  { key: "disc", label: "القرص الغضروفي", pos: [0.55, 0.15, 0.95], dotClass: "bg-[#14B8A6]" },
  { key: "nerves", label: "جذر العصب", pos: [1.25, -0.35, -0.62], dotClass: "bg-amber-400" },
  { key: "spinous", label: "الناتئ الشوكي", pos: [0.0, 0.65, -2.15], dotClass: "bg-[#14B8A6]" },
  {
    key: "hernia",
    label: "انزلاق L4–L5",
    pos: [0.65, -1.22, -0.95],
    dotClass: "bg-rose-500",
    herniaOnly: true,
  },
];

interface PartChipItem {
  key: AnatomyPartKey;
  label: string;
  dotClass?: string;
  ltr?: boolean;
}

const KNEE_CHIPS: PartChipItem[] = [
  { key: "acl", label: "ACL / Meniscus" },
  { key: "pcl", label: "الخلفي PCL" },
  { key: "meniscus", label: "الغضروف الهلالي" },
  { key: "cartilage", label: "الغضروف المفصلي" },
  { key: "patella", label: "الرضفة" },
  { key: "collateral", label: "MCL / LCL" },
];

const SPINE_CHIPS: PartChipItem[] = [
  { key: "lumbar", label: "L1 – L5 Lumbar", ltr: true },
  { key: "disc", label: "الأقراص الغضروفية" },
  { key: "hernia", label: "الانزلاق L4–L5", dotClass: "bg-rose-400" },
  { key: "nerves", label: "جذور الأعصاب", dotClass: "bg-amber-400" },
  { key: "facets", label: "المفاصل الوجيهية" },
  { key: "spinous", label: "الناتئ الشوكي" },
];

const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, val));

// =========================================================================
// Procedural Realistic Medical Textures
// =========================================================================
function createBoneTextures() {
  const size = 512;
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#ddd1bc");
  grad.addColorStop(0.35, "#e5dbc8");
  grad.addColorStop(0.68, "#d8cab2");
  grad.addColorStop(1, "#cfc0a5");
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 480; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 34;
    aCtx.fillStyle =
      Math.random() > 0.5
        ? "rgba(176, 158, 130, 0.11)"
        : "rgba(248, 243, 232, 0.12)";
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle =
      Math.random() > 0.5
        ? "rgba(165, 165, 165, 0.11)"
        : "rgba(95, 95, 95, 0.11)";
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.75, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (let i = 0; i < 820; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 18 + Math.random() * 70;
    aCtx.strokeStyle =
      Math.random() > 0.5
        ? "rgba(155, 138, 112, 0.19)"
        : "rgba(250, 246, 238, 0.2)";
    aCtx.lineWidth = 0.65 + Math.random() * 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + (Math.random() - 0.5) * 3, y + len);
    aCtx.stroke();

    bCtx.strokeStyle =
      Math.random() > 0.5
        ? "rgba(190, 190, 190, 0.22)"
        : "rgba(72, 72, 72, 0.22)";
    bCtx.lineWidth = 0.9;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + (Math.random() - 0.5) * 2, y + len);
    bCtx.stroke();
  }

  for (let i = 0; i < 1050; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.55 + Math.random() * 1.4;
    aCtx.fillStyle = "rgba(138, 120, 96, 0.17)";
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = "rgba(50, 50, 50, 0.29)";
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

function createFibrousTexture(baseHex: string, stripeHex: string) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#787878";
  bCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2.2) {
    ctx.strokeStyle = stripeHex;
    ctx.globalAlpha = 0.18 + Math.random() * 0.32;
    ctx.lineWidth = 0.8 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 2, size * 0.33, x - 2, size * 0.66, x, size);
    ctx.stroke();

    bCtx.strokeStyle = x % 4 < 2 ? "#d4d4d4" : "#303030";
    bCtx.globalAlpha = 0.42;
    bCtx.lineWidth = 1.3;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(x + 2, size * 0.33, x - 2, size * 0.66, x, size);
    bCtx.stroke();
  }

  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 3);

  return { map, bumpMap };
}

function createDiscTextures(baseHex: string, fiberHex: string) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  for (let i = -size; i < size * 2; i += 6) {
    ctx.strokeStyle = fiberHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size * 0.65, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size * 0.65, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    bCtx.strokeStyle = "#c8c8c8";
    bCtx.globalAlpha = 0.32;
    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + size * 0.65, size);
    bCtx.stroke();
  }

  for (let y = 0; y < size; y += 9) {
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);

  return { map, bumpMap };
}

function addUniformVertexColors(geometry: THREE.BufferGeometry, brightness: number) {
  const count = geometry.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = brightness;
    cols[i * 3 + 1] = brightness * 0.98;
    cols[i * 3 + 2] = brightness * 0.94;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(cols, 3));
}

function taperTubeEnds(
  geometry: THREE.BufferGeometry,
  tubularSegs: number,
  radialSegs: number,
  endScale: number
) {
  const pos = geometry.attributes.position;
  const ringStride = radialSegs + 1;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const s = 1 - u * (1 - endScale);
    center.set(0, 0, 0);
    for (let j = 0; j < radialSegs; j++) {
      v.fromBufferAttribute(pos, i * ringStride + j);
      center.add(v);
    }
    center.divideScalar(radialSegs);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * ringStride + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(s).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geometry.computeVertexNormals();
}

// =========================================================================
// Sculpted Knee Anatomical Geometries
// =========================================================================
function buildFemurGeometry() {
  const radialSegs = 64;
  const heightSegs = 56;
  const height = 5.4;
  const geo = new THREE.CylinderGeometry(
    1,
    1,
    height,
    radialSegs,
    heightSegs,
    false
  );
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp((v.y + height / 2) / height, 0, 1);
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let rx: number;
    let rz: number;
    if (t > 0.36) {
      const st = clamp((t - 0.36) / 0.64, 0, 1);
      rx = 0.62 + (1 - st) * 0.18 + Math.pow(Math.max(0, 1 - st), 2.8) * 0.42;
      rz = 0.6 + (1 - st) * 0.14 + Math.pow(Math.max(0, 1 - st), 2.8) * 0.24;
    } else {
      const ct = clamp(t / 0.36, 0, 1);
      const flare = Math.sin(ct * Math.PI * 0.85);
      const sinVal = Math.max(
        0,
        Math.sin(Math.min(1, ct * 1.65) * Math.PI * 0.5)
      );
      const bottomRound = Math.pow(sinVal, 0.55);
      rx = (1.06 + flare * 0.48) * (0.28 + 0.72 * bottomRound);
      rz = (0.82 + flare * 0.32) * (0.28 + 0.72 * bottomRound);
    }

    let x = cosA * rx;
    let z = sinA * rz;
    let y = v.y;
    let ao = 0.98;

    if (t < 0.44) {
      const w = Math.pow(clamp(1 - t / 0.44, 0, 1), 1.35);

      if (sinA < 0) {
        z += sinA * 0.52 * w;
      }

      const centerX = Math.exp(-Math.pow(cosA * 2.8, 2));
      const postFactor = Math.max(0, -sinA * 0.85 + 0.38);
      const notchDepth = centerX * postFactor * w;
      y += notchDepth * 0.58;
      if (sinA < 0.15) {
        z += centerX * Math.max(0, -sinA + 0.15) * 0.55 * w;
      }
      ao -= notchDepth * 0.36;

      if (sinA > 0) {
        const groove = Math.exp(-Math.pow(cosA * 3.3, 2)) * sinA * w;
        z -= groove * 0.26;
        ao -= groove * 0.16;
        const latLip = Math.exp(-Math.pow((cosA - 0.55) * 3.2, 2)) * sinA * w;
        z += latLip * 0.14;
      }

      const condyleLobe = Math.pow(Math.abs(cosA), 1.35) * w;
      y -= condyleLobe * 0.24;
      if (cosA < 0) {
        y -= Math.abs(cosA) * 0.09 * w;
      }

      const epiBand = Math.exp(-Math.pow((t - 0.23) / 0.075, 2));
      const sideMask = Math.pow(Math.abs(cosA), 4);
      x += Math.sign(cosA) * sideMask * epiBand * 0.17;
      ao -= epiBand * (1 - sideMask) * 0.08;
    }

    const shaftBend = Math.max(0, t - 0.26);
    x += shaftBend * 0.22;
    z += Math.sin(t * Math.PI) * 0.1;

    ao = clamp(ao - (1 - t) * 0.05, 0.55, 1.0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao * 0.98;
    colors[i * 3 + 2] = ao * 0.94;

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildFemoralCartilageGeometry() {
  const radialSegs = 56;
  const heightSegs = 24;
  const height = 1.6;
  const geo = new THREE.CylinderGeometry(
    1,
    1,
    height,
    radialSegs,
    heightSegs,
    true
  );
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const localT = clamp((v.y + height / 2) / height, 0, 1);
    const t = 0.02 + localT * 0.25;
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const ct = clamp(t / 0.36, 0, 1);
    const flare = Math.sin(ct * Math.PI * 0.85);
    const sinVal = Math.max(
      0,
      Math.sin(Math.min(1, ct * 1.65) * Math.PI * 0.5)
    );
    const bottomRound = Math.pow(sinVal, 0.55);

    const rx = (1.06 + flare * 0.48) * (0.28 + 0.72 * bottomRound) + 0.032;
    const rz = (0.82 + flare * 0.32) * (0.28 + 0.72 * bottomRound) + 0.032;

    const x = cosA * rx;
    let z = sinA * rz;
    let y = t * 5.4 - 2.7;

    const w = Math.pow(clamp(1 - t / 0.44, 0, 1), 1.35);
    if (sinA < 0) z += sinA * 0.52 * w;

    const centerX = Math.exp(-Math.pow(cosA * 2.8, 2));
    const postFactor = Math.max(0, -sinA * 0.85 + 0.38);
    y += centerX * postFactor * w * 0.58;
    if (sinA < 0.15) z += centerX * Math.max(0, -sinA + 0.15) * 0.55 * w;

    if (sinA > 0) {
      const groove = Math.exp(-Math.pow(cosA * 3.3, 2)) * sinA * w;
      z -= groove * 0.26;
      const latLip = Math.exp(-Math.pow((cosA - 0.55) * 3.2, 2)) * sinA * w;
      z += latLip * 0.14;
    }

    const condyleLobe = Math.pow(Math.abs(cosA), 1.35) * w;
    y -= condyleLobe * 0.24;
    if (cosA < 0) y -= Math.abs(cosA) * 0.09 * w;

    if (localT > 0.78 && Math.abs(cosA) > 0.75) {
      y -= (localT - 0.78) * 1.05;
    }

    pos.setXYZ(i, x, y - 0.025, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function buildTibiaGeometry() {
  const radialSegs = 64;
  const heightSegs = 54;
  const height = 5.4;
  const geo = new THREE.CylinderGeometry(
    1,
    1,
    height,
    radialSegs,
    heightSegs,
    false
  );
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp((v.y + height / 2) / height, 0, 1);
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let rx: number;
    let rz: number;
    if (t < 0.68) {
      const st = clamp(t / 0.68, 0, 1);
      rx = 0.54 + Math.pow(st, 2.3) * 0.34;
      rz = 0.58 + Math.pow(st, 2.3) * 0.26;
    } else {
      const pt = clamp((t - 0.68) / 0.32, 0, 1);
      const topBevel =
        pt > 0.88 ? 1 - Math.pow((pt - 0.88) / 0.12, 2) * 0.14 : 1;
      const flare = Math.pow(pt, 0.72);
      rx = (0.88 + flare * 0.66) * topBevel;
      rz = (0.84 + flare * 0.26) * topBevel;
    }

    const x = cosA * rx;
    let z = sinA * rz;
    let y = v.y;
    let ao = 0.97;

    if (t > 0.86) {
      const topW = clamp((t - 0.86) / 0.14, 0, 1);
      y += sinA * 0.09 * topW;
      const medialDish = Math.exp(-Math.pow((cosA + 0.58) * 2.4, 2)) * topW;
      const lateralDish = Math.exp(-Math.pow((cosA - 0.58) * 2.4, 2)) * topW;
      y -= (medialDish + lateralDish) * 0.1;
      const spine =
        Math.exp(
          -Math.pow(cosA * 4.5, 2) - Math.pow((sinA + 0.08) * 3.0, 2)
        ) * topW;
      y += spine * 0.24;
      ao -= (medialDish + lateralDish) * 0.18;
    }

    const underRim = Math.exp(-Math.pow((t - 0.81) / 0.06, 2));
    ao -= underRim * 0.14;

    const tubY = Math.exp(-Math.pow((t - 0.73) / 0.075, 2));
    const tubA = Math.pow(Math.max(0, sinA), 3.5);
    z += tubY * tubA * 0.32;

    if (t < 0.7 && sinA > 0.2) {
      const crest =
        Math.pow(clamp((sinA - 0.2) / 0.8, 0, 1), 2.2) * (1 - t / 0.7);
      z += crest * 0.22;
    }

    ao = clamp(ao, 0.58, 1.0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao * 0.98;
    colors[i * 3 + 2] = ao * 0.94;

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildFibulaGeometry() {
  const radialSegs = 32;
  const heightSegs = 40;
  const height = 4.6;
  const geo = new THREE.CylinderGeometry(
    1,
    1,
    height,
    radialSegs,
    heightSegs,
    false
  );
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp((v.y + height / 2) / height, 0, 1);
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let r: number;
    if (t < 0.78) {
      r = 0.19 + Math.pow(clamp(t / 0.78, 0, 1), 3) * 0.05;
    } else {
      const ht = clamp((t - 0.78) / 0.22, 0, 1);
      r = 0.23 + Math.sin(ht * Math.PI) * 0.24;
    }

    const x = cosA * r * 0.92;
    const z = sinA * r * 1.05;
    let y = v.y;

    if (t > 0.88 && cosA > 0.1 && sinA < 0.2) {
      y += (t - 0.88) * 1.4 * Math.max(0, cosA);
    }

    const ao = 0.92 - Math.exp(-Math.pow((t - 0.78) / 0.06, 2)) * 0.12;
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao * 0.97;
    colors[i * 3 + 2] = ao * 0.93;

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildPatellaGeometry() {
  const geo = new THREE.SphereGeometry(0.6, 42, 34);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / 0.6;
    const ny = v.y / 0.6;
    const nz = v.z / 0.6;

    const widthScale = ny > 0 ? 1.04 - ny * 0.12 : 1.04 + ny * 0.42;
    const x = v.x * widthScale * 1.06;
    let y = v.y * 1.12;
    let z = v.z * 0.46;

    if (nz < 0) {
      const ridge = Math.exp(-Math.pow((nx + 0.06) * 3.0, 2)) * -nz;
      z -= ridge * 0.14;
    } else {
      z += Math.cos(nx * 1.2) * 0.04 * nz;
    }

    if (ny < -0.5) {
      y -= Math.pow(Math.max(0, -ny - 0.5), 1.5) * 0.24;
    }

    const ao = 0.96 - (nz < 0 ? 0.12 : 0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao * 0.98;
    colors[i * 3 + 2] = ao * 0.94;

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildMeniscusGeometry(isMedial: boolean) {
  const arcSegs = 48;
  const profileSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const radiusX = isMedial ? 0.64 : 0.58;
  const radiusZ = isMedial ? 0.78 : 0.69;
  const startAng = isMedial ? -Math.PI * 0.42 : Math.PI * 0.56;
  const endAng = isMedial ? Math.PI * 1.42 : Math.PI * 2.44;
  const centerX = isMedial ? -0.63 : 0.63;

  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const ang = startAng + u * (endAng - startAng);
    const hornTaper = Math.max(0, Math.sin(u * Math.PI));
    const scale = 0.45 + 0.55 * Math.pow(hornTaper, 0.42);

    const cx = centerX + Math.cos(ang) * radiusX;
    const cz = Math.sin(ang) * radiusZ;
    const dirX = Math.cos(ang);
    const dirZ = Math.sin(ang);

    for (let j = 0; j <= profileSegs; j++) {
      const v = j / profileSegs;
      const pa = v * Math.PI * 2;
      const localR = Math.cos(pa) * 0.5 + 0.5;
      const radialOffset = (localR - 0.42) * 0.4 * scale;
      let h = Math.sin(pa) * (0.04 + 0.15 * localR) * scale;
      if (Math.sin(pa) > 0) h *= 0.85;

      positions.push(cx + dirX * radialOffset, h, cz + dirZ * radialOffset);
      uvs.push(u * 2, v);
    }
  }

  const stride = profileSegs + 1;
  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < profileSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildLigamentMesh(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  partKey: KneePartKey,
  bundleCount = 2
) {
  const group = new THREE.Group();
  for (let b = 0; b < bundleCount; b++) {
    const offset = (b - (bundleCount - 1) / 2) * (radius * 0.65);
    const shifted = points.map((p, idx) => {
      const twist = (idx / (points.length - 1)) * Math.PI * 0.65;
      return new THREE.Vector3(
        p.x + Math.cos(twist) * offset,
        p.y,
        p.z + Math.sin(twist) * offset
      );
    });
    const curve = new THREE.CatmullRomCurve3(shifted);
    const tubeGeo = new THREE.TubeGeometry(
      curve,
      28,
      radius * (bundleCount > 1 ? 0.72 : 1),
      14,
      false
    );
    const mesh = new THREE.Mesh(tubeGeo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.partKey = partKey;
    group.add(mesh);
  }
  return group;
}

function buildRibbonTendon(
  points: THREE.Vector3[],
  width: number,
  thickness: number,
  material: THREE.Material,
  partKey: KneePartKey
) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 28, 1, 14, false);
  const pos = geo.attributes.position;
  const frames = curve.computeFrenetFrames(28, false);
  const radialSegs = 14;

  for (let i = 0; i <= 28; i++) {
    const center = curve.getPointAt(i / 28);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const endFlare = 1 + Math.pow((i / 28 - 0.5) * 2, 2) * 0.25;
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      const ang = (j / radialSegs) * Math.PI * 2;
      const w = Math.cos(ang) * width * 0.5 * endFlare;
      const th = Math.sin(ang) * thickness * 0.5;
      pos.setXYZ(
        idx,
        center.x + B.x * w + N.x * th,
        center.y + B.y * w + N.y * th,
        center.z + B.z * w + N.z * th
      );
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.partKey = partKey;
  return mesh;
}

// =========================================================================
// Sculpted Lumbar Spine Geometries (L1–L5 + S1 + Discs + Neural Arch)
// =========================================================================
function buildVertebralBodyGeometry(rx: number, rz: number, height: number) {
  const radialSegs = 56;
  const heightSegs = 20;
  const geo = new THREE.CylinderGeometry(
    1,
    1,
    height,
    radialSegs,
    heightSegs,
    false
  );
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp((v.y + height / 2) / height, 0, 1);
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rHoriz = Math.hypot(v.x, v.z);

    let shapeScale = 1.0;
    if (sinA < 0) {
      const postCenter = Math.exp(-Math.pow(cosA * 2.1, 2));
      shapeScale -= postCenter * -sinA * 0.28;
    } else {
      shapeScale += sinA * 0.06;
    }

    const midDist = Math.abs(t - 0.5) * 2;
    const waist = 0.87 + 0.13 * Math.pow(midDist, 1.9);
    const rimLip = Math.exp(-Math.pow((midDist - 0.92) / 0.1, 2)) * 0.045;
    const endBevel = midDist > 0.96 ? 1 - (midDist - 0.96) * 1.4 : 1.0;

    const radialFactor = (waist + rimLip) * endBevel * shapeScale;
    const x = v.x * rx * radialFactor;
    const z = v.z * rz * radialFactor;
    let y = v.y;

    if (midDist > 0.97 && rHoriz < 0.85) {
      const dish = (1 - rHoriz * rHoriz) * 0.06;
      y += t > 0.5 ? -dish : dish;
    }

    let ao = 0.95 - (1 - midDist) * 0.11;
    if (sinA < -0.3) ao -= 0.08 * -sinA;
    ao = clamp(ao, 0.62, 1.0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao * 0.98;
    colors[i * 3 + 2] = ao * 0.94;

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildDiscGeometry(
  rx: number,
  rz: number,
  height: number,
  wedgeRad: number
) {
  const radialSegs = 56;
  const heightSegs = 12;
  const geo = new THREE.CylinderGeometry(
    1,
    1,
    height,
    radialSegs,
    heightSegs,
    false
  );
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp((v.y + height / 2) / height, 0, 1);
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let shapeScale = 1.0;
    if (sinA < 0) {
      const postCenter = Math.exp(-Math.pow(cosA * 2.1, 2));
      shapeScale -= postCenter * -sinA * 0.27;
    } else {
      shapeScale += sinA * 0.06;
    }

    const bulge = 1.0 + Math.sin(t * Math.PI) * 0.095;
    const x = v.x * rx * 0.985 * shapeScale * bulge;
    const z = v.z * rz * 0.985 * shapeScale * bulge;
    const wedge = (z / Math.max(0.1, rz)) * Math.sin(wedgeRad) * 0.42;
    const y = v.y * (1 + wedge);

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createLumbarVertebra(
  levelIdx: number,
  scale: number,
  boneMat: THREE.Material,
  facetCartMat: THREE.Material
) {
  const group = new THREE.Group();
  const bodyRx = 1.02 * scale;
  const bodyRz = 0.78 * scale;
  const bodyH = 0.76 * scale;

  const bodyMesh = new THREE.Mesh(
    buildVertebralBodyGeometry(bodyRx, bodyRz, bodyH),
    boneMat
  );
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.userData.partKey = "lumbar";
  group.add(bodyMesh);

  [-1, 1].forEach((side) => {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.56 * scale, 0.14 * scale, -0.46 * scale),
      new THREE.Vector3(side * 0.62 * scale, 0.1 * scale, -0.92 * scale),
      new THREE.Vector3(side * 0.44 * scale, -0.02 * scale, -1.32 * scale),
      new THREE.Vector3(0, -0.08 * scale, -1.48 * scale),
    ]);
    const archGeo = new THREE.TubeGeometry(
      archCurve,
      20,
      0.175 * scale,
      12,
      false
    );
    addUniformVertexColors(archGeo, 0.92);
    const archMesh = new THREE.Mesh(archGeo, boneMat);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    archMesh.userData.partKey = "lumbar";
    group.add(archMesh);

    const tpWidth =
      (levelIdx === 2 ? 1.72 : levelIdx === 4 ? 1.56 : 1.48) * scale;
    const tpCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.58 * scale, 0.08 * scale, -0.88 * scale),
      new THREE.Vector3(side * tpWidth * 0.68, 0.06 * scale, -1.04 * scale),
      new THREE.Vector3(side * tpWidth, 0.02 * scale, -1.14 * scale),
    ]);
    const tpGeo = new THREE.TubeGeometry(tpCurve, 14, 0.135 * scale, 10, false);
    taperTubeEnds(tpGeo, 14, 10, 0.55);
    addUniformVertexColors(tpGeo, 0.94);
    const tpMesh = new THREE.Mesh(tpGeo, boneMat);
    tpMesh.castShadow = true;
    tpMesh.receiveShadow = true;
    tpMesh.userData.partKey = "spinous";
    group.add(tpMesh);

    const supFacet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * scale, 0.17 * scale, 0.44 * scale, 14),
      boneMat
    );
    addUniformVertexColors(supFacet.geometry, 0.93);
    supFacet.position.set(side * 0.56 * scale, 0.34 * scale, -1.04 * scale);
    supFacet.rotation.z = side * -0.14;
    supFacet.rotation.x = 0.12;
    supFacet.castShadow = true;
    supFacet.userData.partKey = "facets";
    group.add(supFacet);

    const infFacet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.13 * scale, 0.44 * scale, 14),
      boneMat
    );
    addUniformVertexColors(infFacet.geometry, 0.91);
    infFacet.position.set(side * 0.44 * scale, -0.32 * scale, -1.2 * scale);
    infFacet.rotation.z = side * 0.08;
    infFacet.rotation.x = -0.1;
    infFacet.castShadow = true;
    infFacet.userData.partKey = "facets";
    group.add(infFacet);

    const fCart = new THREE.Mesh(
      new THREE.SphereGeometry(0.115 * scale, 12, 10),
      facetCartMat
    );
    fCart.position.set(side * 0.52 * scale, 0.49 * scale, -1.02 * scale);
    fCart.scale.set(0.65, 1.0, 1.15);
    fCart.userData.partKey = "facets";
    group.add(fCart);
  });

  const spShape = new THREE.Shape();
  spShape.moveTo(0, 0.24 * scale);
  spShape.quadraticCurveTo(0.42 * scale, 0.26 * scale, 0.86 * scale, 0.08 * scale);
  spShape.quadraticCurveTo(0.98 * scale, -0.05 * scale, 0.9 * scale, -0.3 * scale);
  spShape.quadraticCurveTo(0.46 * scale, -0.44 * scale, 0, -0.26 * scale);
  spShape.closePath();

  const spGeo = new THREE.ExtrudeGeometry(spShape, {
    depth: 0.16 * scale,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.055 * scale,
    bevelThickness: 0.055 * scale,
  });
  spGeo.center();
  addUniformVertexColors(spGeo, 0.93);
  const spMesh = new THREE.Mesh(spGeo, boneMat);
  spMesh.rotation.y = Math.PI * 0.5;
  spMesh.position.set(0, -0.14 * scale, -1.88 * scale);
  spMesh.castShadow = true;
  spMesh.receiveShadow = true;
  spMesh.userData.partKey = "spinous";
  group.add(spMesh);

  return group;
}

function createSacrumBase(boneMat: THREE.Material) {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1, 0.52, 1.05, 48, 16, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp((v.y + 0.525) / 1.05, 0, 1);
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const alaFlare = 1.0 + Math.pow(Math.abs(cosA), 1.6) * (0.35 + 0.35 * t);
    const x = v.x * 1.18 * alaFlare;
    let z = v.z * 0.84;
    const y = v.y;

    if (sinA < -0.5) {
      z -= Math.pow(-sinA - 0.5, 2) * 0.45;
    }

    const ao = clamp(0.88 + t * 0.08, 0.65, 1.0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao * 0.98;
    colors[i * 3 + 2] = ao * 0.94;
    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, boneMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.partKey = "lumbar";
  group.add(mesh);
  return group;
}

export function Ortho3DStage() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsCounterRef = useRef<HTMLSpanElement | null>(null);
  const hotspotBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [activeModel, setActiveModel] = useState<OrthoModelMode>("knee");
  const activeModelRef = useRef<OrthoModelMode>("knee");

  const [viewMode, setViewMode] = useState<ViewMode>("full");
  const viewModeRef = useRef<ViewMode>("full");

  const [selectedPart, setSelectedPart] = useState<AnatomyPartKey | null>(null);

  // Knee flexion (0..105) & Spine bend (-15..32)
  const [kneeFlexDeg, setKneeFlexDeg] = useState(0);
  const kneeFlexRef = useRef(0);

  const [spineBendDeg, setSpineBendDeg] = useState(0);
  const spineBendRef = useRef(0);

  const [autoMotion, setAutoMotion] = useState(false);
  const autoMotionRef = useRef(false);

  const [autoRotate, setAutoRotate] = useState(true);
  const autoRotateRef = useRef(true);

  const [tealHighlight, setTealHighlight] = useState(true);
  const tealHighlightRef = useRef(true);

  const [showHotspots, setShowHotspots] = useState(false);
  const showHotspotsRef = useRef(false);

  // Knee-specific patella visibility
  const [showPatella, setShowPatella] = useState(true);
  const showPatellaRef = useRef(true);

  // Spine-specific clinical toggles
  const [showHernia, setShowHernia] = useState(false);
  const showHerniaRef = useRef(false);

  const [showNerves, setShowNerves] = useState(true);
  const showNervesRef = useRef(true);

  const [webglReady, setWebglReady] = useState(true);

  const camTargetSignalRef = useRef<{
    theta: number;
    phi: number;
    radius: number;
    targetY: number;
    version: number;
  }>({
    theta: 0.34,
    phi: 1.48,
    radius: 10.6,
    targetY: -0.1,
    version: 0,
  });

  useEffect(() => {
    activeModelRef.current = activeModel;
  }, [activeModel]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    kneeFlexRef.current = kneeFlexDeg;
  }, [kneeFlexDeg]);

  useEffect(() => {
    spineBendRef.current = spineBendDeg;
  }, [spineBendDeg]);

  useEffect(() => {
    autoMotionRef.current = autoMotion;
  }, [autoMotion]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    tealHighlightRef.current = tealHighlight;
  }, [tealHighlight]);

  useEffect(() => {
    showHotspotsRef.current = showHotspots;
  }, [showHotspots]);

  useEffect(() => {
    showPatellaRef.current = showPatella;
  }, [showPatella]);

  useEffect(() => {
    showHerniaRef.current = showHernia;
  }, [showHernia]);

  useEffect(() => {
    showNervesRef.current = showNerves;
  }, [showNerves]);

  const focusCamera = useCallback(
    (
      pos: { theta: number; phi: number; radius: number; targetY: number },
      keepAutoRotate?: boolean
    ) => {
      if (keepAutoRotate !== undefined) {
        setAutoRotate(keepAutoRotate);
        autoRotateRef.current = keepAutoRotate;
      }
      camTargetSignalRef.current = {
        ...pos,
        version: camTargetSignalRef.current.version + 1,
      };
    },
    []
  );

  const handleSelectPart = useCallback(
    (partKey: AnatomyPartKey, moveCamera: boolean) => {
      if (partKey === "hernia" && !showHerniaRef.current) {
        setShowHernia(true);
        showHerniaRef.current = true;
      }
      setSelectedPart(partKey);
      const data = ALL_ANATOMY_INFO[partKey];
      if (moveCamera && data?.camPos) {
        focusCamera(data.camPos, false);
      }
    },
    [focusCamera]
  );

  const handleModelSwitch = useCallback(
    (mode: OrthoModelMode) => {
      setActiveModel(mode);
      activeModelRef.current = mode;
      setSelectedPart(null);
      setAutoMotion(false);
      autoMotionRef.current = false;
      setViewMode("full");
      viewModeRef.current = "full";
      if (mode === "spine") {
        focusCamera(
          { theta: 1.08, phi: 1.48, radius: 15.2, targetY: -0.3 },
          true
        );
      } else {
        focusCamera(
          { theta: 0.34, phi: 1.48, radius: 10.6, targetY: -0.1 },
          true
        );
      }
    },
    [focusCamera]
  );

  const handleViewModeChange = useCallback(
    (mode: ViewMode) => {
      setViewMode(mode);
      viewModeRef.current = mode;
      if (mode === "focus") {
        if (activeModelRef.current === "knee") {
          focusCamera({
            theta: camTargetSignalRef.current.theta,
            phi: 1.48,
            radius: 8.4,
            targetY: -0.2,
          });
        } else if (!showNervesRef.current) {
          setShowNerves(true);
          showNervesRef.current = true;
        }
      }
    },
    [focusCamera]
  );

  const handleResetView = useCallback(() => {
    setAutoMotion(false);
    autoMotionRef.current = false;
    setViewMode("full");
    viewModeRef.current = "full";
    setSelectedPart(null);

    if (activeModelRef.current === "knee") {
      setKneeFlexDeg(0);
      kneeFlexRef.current = 0;
      focusCamera(
        { theta: 0.34, phi: 1.48, radius: 10.6, targetY: -0.1 },
        true
      );
    } else {
      setSpineBendDeg(0);
      spineBendRef.current = 0;
      setShowHernia(false);
      showHerniaRef.current = false;
      setShowNerves(true);
      showNervesRef.current = true;
      focusCamera(
        { theta: 1.08, phi: 1.48, radius: 15.2, targetY: -0.3 },
        true
      );
    }
  }, [focusCamera]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced || isMobile) {
      autoRotateRef.current = false;
      setAutoRotate(false);
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: isMobile ? "default" : "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 540;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isMobile;
    if (!isMobile) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.99;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);

    // Sculptural Medical Studio Lighting (balanced 360° warm ivory illumination)
    const hemiLight = new THREE.HemisphereLight(0xf6fafc, 0x9aaab6, 0.64);
    hemiLight.position.set(0, 12, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.15);
    keyLight.position.set(7, 9, 7);
    keyLight.castShadow = !isMobile;
    if (!isMobile) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.48);
    fillLight.position.set(-8, 2, 4);
    scene.add(fillLight);

    const backFillLight = new THREE.DirectionalLight(0xf8fafc, 0.78);
    backFillLight.position.set(4, 6, -9);
    scene.add(backFillLight);

    const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.26);
    rimLight.position.set(-5, 4, -8);
    scene.add(rimLight);

    // Procedural Textures
    const boneTex = createBoneTextures();
    const ligamentRealTex = createFibrousTexture("#dccbb0", "#b59d7a");
    const ligamentTealTex = createFibrousTexture("#0d9488", "#065f5b");
    const pclTealTex = createFibrousTexture("#0f766e", "#042f2e");
    const tendonTex = createFibrousTexture("#e8dfd1", "#c7baa5");
    const discTealTex = createDiscTextures("#0d9488", "#065f5b");
    const discRealTex = createDiscTextures("#c5d4dc", "#95aab6");

    const disposableTextures: THREE.Texture[] = [
      boneTex.map,
      boneTex.bumpMap,
      ligamentRealTex.map,
      ligamentRealTex.bumpMap,
      ligamentTealTex.map,
      ligamentTealTex.bumpMap,
      pclTealTex.map,
      pclTealTex.bumpMap,
      tendonTex.map,
      tendonTex.bumpMap,
      discTealTex.map,
      discTealTex.bumpMap,
      discRealTex.map,
      discRealTex.bumpMap,
    ];

    // Isolated Knee Materials
    const kneeBoneMat = new THREE.MeshStandardMaterial({
      map: boneTex.map,
      bumpMap: boneTex.bumpMap,
      bumpScale: 0.045,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.04,
      transparent: true,
      opacity: 1.0,
    });

    const kneeCartilageMat = new THREE.MeshPhysicalMaterial({
      color: 0xc5e4ef,
      roughness: 0.14,
      metalness: 0.03,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.9,
    });

    const meniscusMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      emissive: 0x042f2e,
      emissiveIntensity: 0.16,
      roughness: 0.26,
      metalness: 0.06,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      transparent: true,
      opacity: 0.95,
    });

    const aclMat = new THREE.MeshStandardMaterial({
      map: ligamentTealTex.map,
      bumpMap: ligamentTealTex.bumpMap,
      bumpScale: 0.045,
      color: 0x14b8a6,
      emissive: 0x0f766e,
      emissiveIntensity: 0.18,
      roughness: 0.42,
      metalness: 0.05,
    });

    const pclMat = new THREE.MeshStandardMaterial({
      map: pclTealTex.map,
      bumpMap: pclTealTex.bumpMap,
      bumpScale: 0.045,
      color: 0x0f766e,
      emissive: 0x134e4a,
      emissiveIntensity: 0.16,
      roughness: 0.46,
      metalness: 0.05,
    });

    const collateralMat = new THREE.MeshStandardMaterial({
      map: ligamentRealTex.map,
      bumpMap: ligamentRealTex.bumpMap,
      bumpScale: 0.04,
      color: 0xd7c7ad,
      roughness: 0.58,
      metalness: 0.02,
      transparent: true,
      opacity: 0.9,
    });

    const tendonMat = new THREE.MeshStandardMaterial({
      map: tendonTex.map,
      bumpMap: tendonTex.bumpMap,
      bumpScale: 0.035,
      color: 0xe9e1d2,
      roughness: 0.5,
      metalness: 0.02,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });

    // Isolated Spine Materials
    const spineBoneMat = new THREE.MeshStandardMaterial({
      map: boneTex.map,
      bumpMap: boneTex.bumpMap,
      bumpScale: 0.045,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.04,
      transparent: true,
      opacity: 1.0,
    });

    const spineFacetCartMat = new THREE.MeshPhysicalMaterial({
      color: 0xc5e4ef,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.9,
    });

    const discMat = new THREE.MeshPhysicalMaterial({
      map: discTealTex.map,
      bumpMap: discTealTex.bumpMap,
      bumpScale: 0.04,
      color: 0x14b8a6,
      emissive: 0x042f2e,
      emissiveIntensity: 0.16,
      roughness: 0.3,
      metalness: 0.05,
      clearcoat: 0.45,
      transparent: true,
      opacity: 0.94,
    });

    const herniaMat = new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      clearcoat: 0.65,
      transparent: true,
      opacity: 0.95,
    });

    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xf4c553,
      emissive: 0x78350f,
      emissiveIntensity: 0.12,
      roughness: 0.42,
      metalness: 0.05,
    });

    const irritatedNerveMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xbe123c,
      emissiveIntensity: 0.35,
      roughness: 0.38,
      metalness: 0.05,
    });

    // =========================================================================
    // 1) Assemble Sculpted Knee Joint Hierarchy
    // =========================================================================
    const kneeRoot = new THREE.Group();
    scene.add(kneeRoot);

    const femurGroup = new THREE.Group();
    kneeRoot.add(femurGroup);

    const femurMesh = new THREE.Mesh(buildFemurGeometry(), kneeBoneMat);
    femurMesh.position.set(0, 3.02, 0);
    femurMesh.castShadow = true;
    femurMesh.receiveShadow = true;
    femurMesh.userData.partKey = "femur";
    femurGroup.add(femurMesh);

    const femoralCartilage = new THREE.Mesh(
      buildFemoralCartilageGeometry(),
      kneeCartilageMat
    );
    femoralCartilage.position.set(0, 3.02, 0);
    femoralCartilage.userData.partKey = "cartilage";
    femurGroup.add(femoralCartilage);

    const tibiaPivot = new THREE.Group();
    tibiaPivot.position.set(0, 0.22, -0.14);
    kneeRoot.add(tibiaPivot);

    const tibiaSubGroup = new THREE.Group();
    tibiaSubGroup.position.set(0, -0.22, 0.14);
    tibiaPivot.add(tibiaSubGroup);

    const tibiaMesh = new THREE.Mesh(buildTibiaGeometry(), kneeBoneMat);
    tibiaMesh.position.set(0, -3.36, 0);
    tibiaMesh.castShadow = true;
    tibiaMesh.receiveShadow = true;
    tibiaMesh.userData.partKey = "tibia";
    tibiaSubGroup.add(tibiaMesh);

    const tibialPadGeo = new THREE.CylinderGeometry(0.52, 0.55, 0.08, 32);
    const medTibCart = new THREE.Mesh(tibialPadGeo, kneeCartilageMat);
    medTibCart.position.set(-0.62, -0.64, -0.02);
    medTibCart.scale.set(1.04, 1, 1.28);
    medTibCart.userData.partKey = "cartilage";
    tibiaSubGroup.add(medTibCart);

    const latTibCart = new THREE.Mesh(tibialPadGeo, kneeCartilageMat);
    latTibCart.position.set(0.62, -0.64, -0.02);
    latTibCart.scale.set(0.98, 1, 1.22);
    latTibCart.userData.partKey = "cartilage";
    tibiaSubGroup.add(latTibCart);

    const fibulaMesh = new THREE.Mesh(buildFibulaGeometry(), kneeBoneMat);
    fibulaMesh.position.set(1.24, -3.52, -0.42);
    fibulaMesh.rotation.z = 0.03;
    fibulaMesh.castShadow = true;
    fibulaMesh.receiveShadow = true;
    fibulaMesh.userData.partKey = "fibula";
    tibiaSubGroup.add(fibulaMesh);

    const medialMeniscus = new THREE.Mesh(
      buildMeniscusGeometry(true),
      meniscusMat
    );
    medialMeniscus.position.set(0, -0.49, -0.04);
    medialMeniscus.castShadow = true;
    medialMeniscus.receiveShadow = true;
    medialMeniscus.userData.partKey = "meniscus";
    tibiaSubGroup.add(medialMeniscus);

    const lateralMeniscus = new THREE.Mesh(
      buildMeniscusGeometry(false),
      meniscusMat
    );
    lateralMeniscus.position.set(0, -0.49, -0.04);
    lateralMeniscus.castShadow = true;
    lateralMeniscus.receiveShadow = true;
    lateralMeniscus.userData.partKey = "meniscus";
    tibiaSubGroup.add(lateralMeniscus);

    const aclGroup = buildLigamentMesh(
      [
        new THREE.Vector3(-0.08, -0.58, 0.34),
        new THREE.Vector3(0.06, -0.14, 0.06),
        new THREE.Vector3(0.22, 0.34, -0.24),
      ],
      0.13,
      aclMat,
      "acl",
      2
    );
    kneeRoot.add(aclGroup);

    const pclGroup = buildLigamentMesh(
      [
        new THREE.Vector3(0.08, -0.64, -0.5),
        new THREE.Vector3(-0.04, -0.1, -0.3),
        new THREE.Vector3(-0.2, 0.35, -0.06),
      ],
      0.15,
      pclMat,
      "pcl",
      2
    );
    kneeRoot.add(pclGroup);

    const mclMesh = buildRibbonTendon(
      [
        new THREE.Vector3(-1.32, 0.88, -0.1),
        new THREE.Vector3(-1.36, -0.25, -0.05),
        new THREE.Vector3(-1.04, -1.74, 0.04),
      ],
      0.4,
      0.1,
      collateralMat,
      "collateral"
    );
    kneeRoot.add(mclMesh);

    const lclGroup = buildLigamentMesh(
      [
        new THREE.Vector3(1.32, 0.86, -0.16),
        new THREE.Vector3(1.38, -0.25, -0.3),
        new THREE.Vector3(1.28, -1.28, -0.42),
      ],
      0.11,
      collateralMat,
      "collateral",
      1
    );
    kneeRoot.add(lclGroup);

    const patellaAssembly = new THREE.Group();
    kneeRoot.add(patellaAssembly);

    const patellaMesh = new THREE.Mesh(buildPatellaGeometry(), kneeBoneMat);
    patellaMesh.position.set(0, 0.78, 1.24);
    patellaMesh.castShadow = true;
    patellaMesh.receiveShadow = true;
    patellaMesh.userData.partKey = "patella";
    patellaAssembly.add(patellaMesh);

    const patellarTendon = buildRibbonTendon(
      [
        new THREE.Vector3(0, 0.14, 1.2),
        new THREE.Vector3(0, -0.74, 1.14),
        new THREE.Vector3(0, -1.82, 0.96),
      ],
      0.5,
      0.1,
      tendonMat,
      "patella"
    );
    patellaAssembly.add(patellarTendon);

    const quadTendon = buildRibbonTendon(
      [
        new THREE.Vector3(0, 1.32, 1.14),
        new THREE.Vector3(0, 2.22, 0.98),
        new THREE.Vector3(0, 3.2, 0.78),
      ],
      0.72,
      0.12,
      tendonMat,
      "patella"
    );
    patellaAssembly.add(quadTendon);

    const kneeRingMat = new THREE.MeshBasicMaterial({
      color: 0x0f2429,
      transparent: true,
      opacity: 0.22,
    });
    const kneeOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.5, 0.016, 12, 120),
      kneeRingMat
    );
    kneeOrbitRing.rotation.x = Math.PI * 0.47;
    kneeOrbitRing.rotation.y = 0.14;
    kneeOrbitRing.position.set(0, -0.34, 0);
    kneeRoot.add(kneeOrbitRing);

    // =========================================================================
    // 2) Assemble Articulated Sculpted Lumbar Spine (S1 Base -> L5..L1)
    // =========================================================================
    const spineRoot = new THREE.Group();
    spineRoot.visible = false;
    scene.add(spineRoot);

    const LEVELS = [
      { name: "L5", scale: 1.12, baseTilt: -0.14, discH: 0.36 },
      { name: "L4", scale: 1.08, baseTilt: -0.09, discH: 0.34 },
      { name: "L3", scale: 1.04, baseTilt: -0.04, discH: 0.32 },
      { name: "L2", scale: 0.99, baseTilt: 0.02, discH: 0.3 },
      { name: "L1", scale: 0.94, baseTilt: 0.06, discH: 0.28 },
    ];

    const sacrumGroup = createSacrumBase(spineBoneMat);
    sacrumGroup.position.set(0, -3.15, -0.35);
    sacrumGroup.rotation.x = 0.26;
    spineRoot.add(sacrumGroup);

    const segmentPivots: { pivot: THREE.Group; baseTilt: number; name: string }[] =
      [];
    const nerveRootGroups: THREE.Group[] = [];
    let herniaBulgeMesh: THREE.Mesh | null = null;
    let l5RightNerveMesh: THREE.Mesh | null = null;

    let parentNode: THREE.Group = spineRoot;
    const startY = -2.42;
    const startZ = -0.18;

    LEVELS.forEach((lvl, idx) => {
      const pivot = new THREE.Group();
      if (idx === 0) {
        pivot.position.set(0, startY, startZ);
      } else {
        pivot.position.set(0, 1.12 * LEVELS[idx - 1].scale, 0);
      }
      pivot.rotation.x = lvl.baseTilt;
      parentNode.add(pivot);
      segmentPivots.push({ pivot, baseTilt: lvl.baseTilt, name: lvl.name });

      const discRx = 1.02 * lvl.scale;
      const discRz = 0.78 * lvl.scale;
      const discMesh = new THREE.Mesh(
        buildDiscGeometry(discRx, discRz, lvl.discH, 0.14),
        discMat
      );
      discMesh.position.set(0, -0.02, 0);
      discMesh.castShadow = true;
      discMesh.receiveShadow = true;
      discMesh.userData.partKey = idx === 1 ? "hernia" : "disc";
      pivot.add(discMesh);

      if (idx === 1) {
        const herniaGeo = new THREE.SphereGeometry(0.28, 24, 18);
        herniaBulgeMesh = new THREE.Mesh(herniaGeo, herniaMat);
        herniaBulgeMesh.scale.set(0.95, 0.62, 1.35);
        herniaBulgeMesh.position.set(0.5, -0.02, -0.78);
        herniaBulgeMesh.visible = false;
        herniaBulgeMesh.userData.partKey = "hernia";
        pivot.add(herniaBulgeMesh);
      }

      const vertebra = createLumbarVertebra(
        4 - idx,
        lvl.scale,
        spineBoneMat,
        spineFacetCartMat
      );
      vertebra.position.set(0, lvl.discH * 0.5 + 0.37 * lvl.scale, 0);
      pivot.add(vertebra);

      const nerveGroup = new THREE.Group();
      pivot.add(nerveGroup);
      nerveRootGroups.push(nerveGroup);

      const sacSeg = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.22 * lvl.scale,
          0.24 * lvl.scale,
          1.16 * lvl.scale,
          16
        ),
        nerveMat
      );
      sacSeg.position.set(0, 0.5 * lvl.scale, -0.95 * lvl.scale);
      sacSeg.userData.partKey = "nerves";
      nerveGroup.add(sacSeg);

      [-1, 1].forEach((side) => {
        const rootCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.12, 0.28 * lvl.scale, -0.94 * lvl.scale),
          new THREE.Vector3(
            side * 0.66 * lvl.scale,
            0.04 * lvl.scale,
            -0.82 * lvl.scale
          ),
          new THREE.Vector3(
            side * 1.18 * lvl.scale,
            -0.34 * lvl.scale,
            -0.62 * lvl.scale
          ),
          new THREE.Vector3(
            side * 1.48 * lvl.scale,
            -0.72 * lvl.scale,
            -0.45 * lvl.scale
          ),
        ]);
        const rootGeo = new THREE.TubeGeometry(
          rootCurve,
          18,
          0.072 * lvl.scale,
          10,
          false
        );
        const rootMesh = new THREE.Mesh(rootGeo, nerveMat);
        rootMesh.userData.partKey = "nerves";
        nerveGroup.add(rootMesh);

        const drg = new THREE.Mesh(
          new THREE.SphereGeometry(0.105 * lvl.scale, 12, 10),
          nerveMat
        );
        drg.position.set(
          side * 0.72 * lvl.scale,
          0.0 * lvl.scale,
          -0.8 * lvl.scale
        );
        drg.scale.set(1.25, 0.85, 0.85);
        drg.userData.partKey = "nerves";
        nerveGroup.add(drg);

        if (idx === 1 && side === 1) {
          l5RightNerveMesh = rootMesh;
        }
      });

      parentNode = pivot;
    });

    const spineRingMat = new THREE.MeshBasicMaterial({
      color: 0x0f2429,
      transparent: true,
      opacity: 0.22,
    });
    const spineOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.016, 12, 120),
      spineRingMat
    );
    spineOrbitRing.rotation.x = Math.PI * 0.47;
    spineOrbitRing.rotation.y = 0.12;
    spineOrbitRing.position.set(0, -0.15, -0.4);
    spineRoot.add(spineOrbitRing);

    // Floating Biomedical Micro-Particles
    const particleCount = 44;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const rad = 2.0 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      pPositions[i * 3] = Math.cos(theta) * rad;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 8.2;
      pPositions[i * 3 + 2] = Math.sin(theta) * rad;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(pPositions, 3)
    );
    const particleMat = new THREE.PointsMaterial({
      color: 0x14b8a6,
      size: 0.072,
      transparent: true,
      opacity: 0.52,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // =========================================================================
    // Camera Orbit Controls, Raycasting & Lifecycle
    // =========================================================================
    const camState = {
      theta: 0.34,
      phi: 1.48,
      radius: 10.6,
      targetY: -0.1,
      desiredTheta: 0.34,
      desiredPhi: 1.48,
      desiredRadius: 10.6,
      desiredTargetY: -0.1,
      isDragging: false,
      dragMoved: false,
      lastX: 0,
      lastY: 0,
      parallaxX: 0,
      parallaxY: 0,
    };

    let scrollFactor = 0;
    let isVisible = true;
    let lastSignalVersion = camTargetSignalRef.current.version;
    let lastAppliedTeal = tealHighlightRef.current;

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    const canvas = renderer.domElement;
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";

    const onPointerDown = (e: PointerEvent) => {
      camState.isDragging = true;
      camState.dragMoved = false;
      autoRotateRef.current = false;
      setAutoRotate(false);
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      canvas.style.cursor = "grabbing";
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isMobile && e.pointerType !== "touch") {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          camState.parallaxX = clamp(nx, -1.5, 1.5) * 0.12;
          camState.parallaxY = clamp(ny, -1.5, 1.5) * 0.08;
        }
      }

      if (!camState.isDragging) return;
      const dx = e.clientX - camState.lastX;
      const dy = e.clientY - camState.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        camState.dragMoved = true;
      }
      camState.desiredTheta -= dx * 0.0085;
      camState.desiredPhi = clamp(camState.desiredPhi - dy * 0.0075, 0.45, 2.65);
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!camState.isDragging) return;
      camState.isDragging = false;
      canvas.style.cursor = "grab";
      if (!camState.dragMoved) {
        const rect = canvas.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        const targetGroup =
          activeModelRef.current === "knee" ? kneeRoot : spineRoot;
        const hits = raycaster.intersectObjects(targetGroup.children, true);
        for (let i = 0; i < hits.length; i++) {
          const obj = hits[i].object;
          const partKey = obj.userData?.partKey as AnatomyPartKey | undefined;
          if (obj.visible && partKey) {
            if (partKey === "hernia" && !showHerniaRef.current) {
              setShowHernia(true);
              showHerniaRef.current = true;
            }
            setSelectedPart(partKey);
            break;
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camState.desiredRadius = clamp(
        camState.desiredRadius + e.deltaY * 0.0055,
        5.6,
        20.0
      );
    };

    const onScroll = () => {
      scrollFactor = Math.min(window.scrollY / 650, 1.2);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const resizeObserver = new ResizeObserver(() => {
      if (!renderer || !container) return;
      const w = container.clientWidth || 560;
      const h = Math.max(1, container.clientHeight || 540);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const applyKneeFlexionPose = (deg: number) => {
      const rad = THREE.MathUtils.degToRad(deg);
      tibiaPivot.rotation.x = rad;
      tibiaPivot.position.z = -0.14 - Math.sin(rad) * 0.22;

      patellaAssembly.position.y = -Math.sin(rad) * 0.58;
      patellaAssembly.position.z = -Math.sin(rad * 0.6) * 0.26;
      patellaAssembly.rotation.x = rad * 0.42;

      aclGroup.rotation.x = rad * 0.14;
      pclGroup.rotation.x = rad * 0.18;
      return rad;
    };

    const applySpineBendPose = (deg: number) => {
      const perLevelRad =
        THREE.MathUtils.degToRad(deg) / segmentPivots.length;
      segmentPivots.forEach((seg) => {
        seg.pivot.rotation.x = seg.baseTilt + perLevelRad;
      });
    };

    const applyHighlightStyles = (isTeal: boolean) => {
      if (isTeal) {
        meniscusMat.color.setHex(0x0d9488);
        meniscusMat.emissive.setHex(0x042f2e);
        meniscusMat.emissiveIntensity = 0.16;
        aclMat.map = ligamentTealTex.map;
        aclMat.color.setHex(0x14b8a6);
        aclMat.emissiveIntensity = 0.18;
        pclMat.map = pclTealTex.map;
        pclMat.color.setHex(0x0f766e);
        pclMat.emissiveIntensity = 0.16;

        discMat.map = discTealTex.map;
        discMat.bumpMap = discTealTex.bumpMap;
        discMat.color.setHex(0x14b8a6);
        discMat.emissiveIntensity = 0.16;
      } else {
        meniscusMat.color.setHex(0xcfdbe0);
        meniscusMat.emissive.setHex(0x000000);
        meniscusMat.emissiveIntensity = 0;
        aclMat.map = ligamentRealTex.map;
        aclMat.color.setHex(0xd6c1a0);
        aclMat.emissiveIntensity = 0;
        pclMat.map = ligamentRealTex.map;
        pclMat.color.setHex(0xbca47f);
        pclMat.emissiveIntensity = 0;

        discMat.map = discRealTex.map;
        discMat.bumpMap = discRealTex.bumpMap;
        discMat.color.setHex(0xd6e1e7);
        discMat.emissiveIntensity = 0;
      }
      aclMat.needsUpdate = true;
      pclMat.needsUpdate = true;
      discMat.needsUpdate = true;
    };

    const applyKneeViewMode = (mode: ViewMode, patellaVisible: boolean) => {
      if (mode === "full") {
        kneeBoneMat.opacity = 1.0;
        kneeBoneMat.depthWrite = true;
        kneeCartilageMat.opacity = 0.9;
        patellaAssembly.visible = patellaVisible;
        collateralMat.opacity = 0.9;
      } else if (mode === "focus") {
        kneeBoneMat.opacity = 0.38;
        kneeBoneMat.depthWrite = false;
        kneeCartilageMat.opacity = 0.3;
        patellaAssembly.visible = false;
        collateralMat.opacity = 0.92;
      } else {
        kneeBoneMat.opacity = 0.24;
        kneeBoneMat.depthWrite = false;
        kneeCartilageMat.opacity = 0.42;
        patellaAssembly.visible = patellaVisible;
        collateralMat.opacity = 0.72;
      }
    };

    const applySpineViewMode = (mode: ViewMode) => {
      if (mode === "full") {
        spineBoneMat.opacity = 1.0;
        spineBoneMat.depthWrite = true;
        spineFacetCartMat.opacity = 0.9;
      } else if (mode === "focus") {
        spineBoneMat.opacity = 0.34;
        spineBoneMat.depthWrite = false;
        spineFacetCartMat.opacity = 0.35;
      } else {
        spineBoneMat.opacity = 0.22;
        spineBoneMat.depthWrite = false;
        spineFacetCartMat.opacity = 0.3;
      }
    };

    const tempVec = new THREE.Vector3();
    const xAxis = new THREE.Vector3(1, 0, 0);
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameCount = 0;
    let lastFpsTime = performance.now();
    let lastUiSync = 0;
    let lastRenderSig = "";

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const sig = camTargetSignalRef.current;
      if (sig.version !== lastSignalVersion) {
        lastSignalVersion = sig.version;
        camState.desiredTheta = sig.theta;
        camState.desiredPhi = sig.phi;
        camState.desiredRadius = sig.radius;
        camState.desiredTargetY = sig.targetY;
      }

      if (tealHighlightRef.current !== lastAppliedTeal) {
        lastAppliedTeal = tealHighlightRef.current;
        applyHighlightStyles(lastAppliedTeal);
      }

      const isKnee = activeModelRef.current === "knee";
      const herniaActive = !isKnee && showHerniaRef.current;
      const isActivelyAnimating =
        autoRotateRef.current ||
        autoMotionRef.current ||
        camState.isDragging ||
        herniaActive;

      if (!isMobile || isActivelyAnimating) {
        elapsed += dt;
      }

      kneeRoot.visible = isKnee;
      spineRoot.visible = !isKnee;

      if (autoRotateRef.current && !camState.isDragging && !prefersReduced) {
        camState.desiredTheta += dt * (isKnee ? 0.22 : 0.2);
      }

      let currentKneeFlexRad = 0;
      let currentDegForSig = 0;
      if (isKnee) {
        applyKneeViewMode(viewModeRef.current, showPatellaRef.current);
        let deg = kneeFlexRef.current;
        if (autoMotionRef.current && !prefersReduced) {
          deg = (Math.sin(elapsed * 1.45) * 0.5 + 0.5) * 85;
          kneeFlexRef.current = deg;
          if (now - lastUiSync > 50) {
            lastUiSync = now;
            setKneeFlexDeg(Math.round(deg));
          }
        }
        currentDegForSig = deg;
        currentKneeFlexRad = applyKneeFlexionPose(deg);
      } else {
        applySpineViewMode(viewModeRef.current);
        if (herniaBulgeMesh) {
          herniaBulgeMesh.visible = herniaActive;
          if (herniaActive) {
            const pulse = 1 + Math.sin(elapsed * 4.2) * 0.07;
            herniaBulgeMesh.scale.set(
              0.95 * pulse,
              0.62 * pulse,
              1.35 * pulse
            );
          }
        }
        if (l5RightNerveMesh) {
          l5RightNerveMesh.material = herniaActive
            ? irritatedNerveMat
            : nerveMat;
        }
        const nervesActive = showNervesRef.current;
        nerveRootGroups.forEach((g) => {
          g.visible = nervesActive;
        });

        let deg = spineBendRef.current;
        if (autoMotionRef.current && !prefersReduced) {
          deg = Math.sin(elapsed * 1.35) * 20 + 8;
          spineBendRef.current = deg;
          if (now - lastUiSync > 50) {
            lastUiSync = now;
            setSpineBendDeg(Math.round(deg));
          }
        }
        currentDegForSig = deg;
        applySpineBendPose(deg);
      }

      const damp = 1 - Math.exp(-dt * 6.5);
      camState.theta += (camState.desiredTheta - camState.theta) * damp;
      camState.phi += (camState.desiredPhi - camState.phi) * damp;
      camState.radius += (camState.desiredRadius - camState.radius) * damp;
      camState.targetY += (camState.desiredTargetY - camState.targetY) * damp;

      const effTheta = camState.theta + camState.parallaxX + scrollFactor * 0.25;
      const effPhi = clamp(
        camState.phi + camState.parallaxY + scrollFactor * 0.06,
        0.4,
        2.7
      );

      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;

      const renderSig = `${isKnee ? "k" : "s"}|${viewModeRef.current}|${showPatellaRef.current ? 1 : 0}|${showNervesRef.current ? 1 : 0}|${showHotspotsRef.current ? 1 : 0}|${tealHighlightRef.current ? 1 : 0}|${herniaActive ? 1 : 0}|${currentDegForSig.toFixed(1)}|${effTheta.toFixed(3)}|${effPhi.toFixed(3)}|${camState.radius.toFixed(2)}|${camState.targetY.toFixed(2)}|${cw}x${ch}`;

      if (isMobile && !isActivelyAnimating && renderSig === lastRenderSig) {
        return;
      }
      lastRenderSig = renderSig;

      frameCount++;
      if (now - lastFpsTime >= 600) {
        const fps = Math.min(
          60,
          Math.round((frameCount * 1000) / (now - lastFpsTime))
        );
        if (fpsCounterRef.current) {
          fpsCounterRef.current.textContent = String(fps);
        }
        frameCount = 0;
        lastFpsTime = now;
      }

      camera.position.x =
        camState.radius * Math.sin(effPhi) * Math.sin(effTheta);
      camera.position.y =
        camState.targetY + camState.radius * Math.cos(effPhi);
      camera.position.z =
        camState.radius * Math.sin(effPhi) * Math.cos(effTheta);
      camera.lookAt(0, camState.targetY, 0);

      if (!isMobile || isActivelyAnimating) {
        kneeOrbitRing.rotation.z = elapsed * 0.18;
        spineOrbitRing.rotation.z = elapsed * 0.18;
        particles.rotation.y = elapsed * 0.06;
      }

      // Project active 3D anatomical hotspots
      const activeHotspots = isKnee ? KNEE_HOTSPOTS : SPINE_HOTSPOTS;
      activeHotspots.forEach((hs, idx) => {
        const btn = hotspotBtnRefs.current[idx];
        if (!btn) return;
        const hidden = isKnee
          ? !showHotspotsRef.current ||
            (hs.key === "patella" &&
              (!showPatellaRef.current || viewModeRef.current === "focus"))
          : !showHotspotsRef.current ||
            (hs.herniaOnly && !showHerniaRef.current) ||
            (hs.key === "nerves" && !showNervesRef.current);

        if (hidden) {
          btn.style.opacity = "0";
          btn.style.pointerEvents = "none";
          return;
        }
        tempVec.set(hs.pos[0], hs.pos[1], hs.pos[2]);
        if (isKnee && hs.key === "meniscus") {
          tempVec.applyAxisAngle(xAxis, currentKneeFlexRad);
        }
        tempVec.project(camera);
        if (tempVec.z > 1) {
          btn.style.opacity = "0";
          btn.style.pointerEvents = "none";
          return;
        }
        const sx = (tempVec.x * 0.5 + 0.5) * cw;
        const sy = (-tempVec.y * 0.5 + 0.5) * ch;
        btn.style.left = `${sx}px`;
        btn.style.top = `${sy}px`;
        btn.style.opacity = "0.94";
        btn.style.pointerEvents = "auto";
      });

      renderer?.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer.disconnect();
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);

      disposableTextures.forEach((tex) => tex.dispose());
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  const isKnee = activeModel === "knee";
  const selectedDetail = selectedPart ? ALL_ANATOMY_INFO[selectedPart] : null;
  const activeHotspots = isKnee ? KNEE_HOTSPOTS : SPINE_HOTSPOTS;
  const activeChips = isKnee ? KNEE_CHIPS : SPINE_CHIPS;

  return (
    <div className="relative w-full h-[520px] sm:h-[570px] lg:h-[600px] rounded-[28px] glass-card-strong medical-grid-bg overflow-hidden flex flex-col justify-between p-3.5 sm:p-5">
      {/* Top Interactive Switcher Bar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          {/* Knee vs Spine Switcher */}
          <div
            role="group"
            aria-label="اختيار النموذج التشريحي ثلاثي الأبعاد"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-xs"
          >
            {(
              [
                { id: "knee", label: "مفصل الركبة 3D" },
                { id: "spine", label: "العمود الفقري 3D" },
              ] as const
            ).map((item) => {
              const active = activeModel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModelSwitch(item.id)}
                  className={`relative px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    active ? "text-white" : "text-[#0F172A] hover:text-[#0D9488]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ortho3dModelPill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#0F172A]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Model-Specific View Modes */}
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/88 backdrop-blur-md border border-slate-200/80 shadow-xs text-[11px] font-bold">
            {(
              [
                { id: "full", label: "تشريح كامل" },
                {
                  id: "focus",
                  label: isKnee ? "الأربطة والغضاريف" : "الأقراص والأعصاب",
                },
                { id: "xray", label: "شفافية العظام" },
              ] as const
            ).map((m) => {
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleViewModeChange(m.id)}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                    active
                      ? "bg-[#0D9488] text-white shadow-xs"
                      : "text-slate-700 hover:text-slate-950"
                  } ${m.id === "xray" ? "hidden sm:inline-flex" : ""}`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <span className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFBF1]/90 text-[#0F766E] text-[11px] font-bold border border-[#0D9488]/25">
          <span
            className="w-2 h-2 rounded-full bg-[#0D9488] animate-pulse"
            aria-hidden="true"
          />
          <span>
            نموذج تشريحي تفاعلي{" "}
            <span ref={fpsCounterRef} className="font-mono">
              60
            </span>
            fps
          </span>
        </span>
      </div>

      {/* Three.js Canvas Mount + Projected 3D Hotspots */}
      {webglReady ? (
        <div
          dir="ltr"
          className="absolute inset-0 w-full h-full select-none"
        >
          <div
            ref={mountRef}
            aria-label="نموذج تشريحي ثلاثي الأبعاد تفاعلي لمفصل الركبة والعمود الفقري"
            className="w-full h-full"
          />
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
            {activeHotspots.map((hs, idx) => (
              <button
                key={`${activeModel}-${hs.key}`}
                ref={(el) => {
                  hotspotBtnRefs.current[idx] = el;
                }}
                type="button"
                dir="rtl"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPart(hs.key, true);
                }}
                style={{
                  transform: "translate(-50%, -50%)",
                  right: "auto",
                  opacity: 0,
                }}
                className="absolute bg-white/88 backdrop-blur-md border border-slate-200/90 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold text-slate-800 hover:bg-[#0D9488] hover:text-white transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${hs.dotClass}`} />
                <span>{hs.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-2 p-6 rounded-2xl bg-white/80 border border-slate-200">
            <strong className="font-heading text-base text-[#0F172A] block">
              {isKnee
                ? "مفصل الركبة والغضاريف والأربطة"
                : "العمود الفقري والفقرات القطنية"}
            </strong>
            <span className="text-xs text-[#475569]">
              معاينة تشريحية رقمية عالية الدقة
            </span>
          </div>
        </div>
      )}

      {/* Floating Anatomical Clinical Info Card */}
      {selectedDetail && (
        <aside className="absolute top-16 right-3 sm:right-5 z-20 w-[calc(100%-1.5rem)] sm:w-68 bg-white/92 backdrop-blur-md border border-slate-200/90 rounded-2xl p-3.5 text-right shadow-xl">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div>
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 mb-1">
                {selectedDetail.tag}
              </span>
              <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                {selectedDetail.title}
              </h3>
              <p
                className="text-[10.5px] font-medium text-slate-500 font-mono"
                dir="ltr"
              >
                {selectedDetail.en}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPart(null)}
              aria-label="إغلاق بطاقة التفاصيل"
              className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-slate-600 mb-2">
            {selectedDetail.desc}
          </p>
          <div className="bg-slate-50/95 border border-slate-200/80 rounded-xl p-2">
            <div className="text-[10.5px] font-bold text-teal-800 mb-0.5">
              {isKnee
                ? "الإصابات الشائعة في العيادة:"
                : "الحالات الشائعة في العيادة:"}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600">
              {selectedDetail.clinical}
            </p>
          </div>
        </aside>
      )}

      {/* Left Floating Motion Slider & Anatomical Layer Toggles */}
      <div className="absolute left-3 sm:left-4 top-22 z-20 flex flex-col gap-1.5 w-36 sm:w-40 pointer-events-auto">
        <div className="bg-white/88 backdrop-blur-md border border-slate-200/90 rounded-2xl p-2.5 shadow-sm">
          <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-700 mb-1">
            <span>
              {isKnee ? "زاوية ثني الركبة" : "انحناء العمود الفقري"}
            </span>
            <span className="font-mono text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded-md tabular-nums">
              {isKnee ? kneeFlexDeg : spineBendDeg}°
            </span>
          </div>
          <input
            type="range"
            min={isKnee ? 0 : -15}
            max={isKnee ? 105 : 32}
            value={isKnee ? kneeFlexDeg : spineBendDeg}
            aria-label={
              isKnee ? "زاوية ثني الركبة" : "زاوية انحناء العمود الفقري"
            }
            onChange={(e) => {
              setAutoMotion(false);
              autoMotionRef.current = false;
              const val = Number(e.target.value);
              if (isKnee) {
                setKneeFlexDeg(val);
                kneeFlexRef.current = val;
              } else {
                setSpineBendDeg(val);
                spineBendRef.current = val;
              }
            }}
            className="w-full accent-[#0D9488] h-1.5 rounded-full cursor-pointer mb-2"
          />
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => {
                const next = !autoMotion;
                setAutoMotion(next);
                autoMotionRef.current = next;
              }}
              className={`flex-1 text-[10.5px] font-bold py-1 px-1.5 rounded-lg transition cursor-pointer ${
                autoMotion
                  ? "bg-[#0D9488] text-white"
                  : "bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800"
              }`}
            >
              {autoMotion ? "إيقاف الحركة" : "حركة تلقائية"}
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="إعادة ضبط العرض"
              className="text-[10.5px] font-bold py-1 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
            >
              إعادة
            </button>
          </div>
        </div>

        <div className="hidden sm:flex bg-white/88 backdrop-blur-md border border-slate-200/90 rounded-2xl p-1.5 flex-col gap-1 text-[10.5px] font-bold shadow-sm">
          {!isKnee && (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = !showHernia;
                  setShowHernia(next);
                  showHerniaRef.current = next;
                  if (next) handleSelectPart("hernia", true);
                }}
                className="flex items-center justify-between px-2 py-1 rounded-xl hover:bg-rose-50/80 transition cursor-pointer"
              >
                <span className="text-slate-700">محاكاة انزلاق L4–L5</span>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    showHernia
                      ? "bg-rose-500 ring-2 ring-rose-200"
                      : "bg-slate-300 ring-2 ring-slate-200"
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => setShowNerves((v) => !v)}
                className="flex items-center justify-between px-2 py-1 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
              >
                <span className="text-slate-700">جذور الأعصاب الشوكية</span>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    showNerves
                      ? "bg-amber-400 ring-2 ring-amber-200"
                      : "bg-slate-300 ring-2 ring-slate-200"
                  }`}
                />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setTealHighlight((v) => !v)}
            className="flex items-center justify-between px-2 py-1 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
          >
            <span className="text-slate-700">
              {isKnee ? "تمييز الأربطة (Teal)" : "تمييز الأقراص (Teal)"}
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                tealHighlight
                  ? "bg-teal-500 ring-2 ring-teal-200"
                  : "bg-slate-300 ring-2 ring-slate-200"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
          >
            <span className="text-slate-700 font-bold">
              {showHotspots ? "إخفاء التسميات" : "إظهار التسميات"}
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                showHotspots
                  ? "bg-teal-500 ring-2 ring-teal-200"
                  : "bg-slate-300 ring-2 ring-slate-200"
              }`}
            />
          </button>

          {isKnee && (
            <button
              type="button"
              onClick={() => setShowPatella((v) => !v)}
              className="flex items-center justify-between px-2 py-1 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
            >
              <span className="text-slate-700">الرضفة والوتر</span>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  showPatella
                    ? "bg-teal-500 ring-2 ring-teal-200"
                    : "bg-slate-300 ring-2 ring-slate-200"
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Quick Anatomy Focus Chips & Hint Pill */}
      <div className="relative z-20 flex flex-col gap-2 pointer-events-auto">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip, idx) => {
              const isActive =
                selectedPart === chip.key || (!selectedPart && idx === 0);
              return (
                <button
                  key={`${activeModel}-${chip.key}`}
                  type="button"
                  onClick={() => handleSelectPart(chip.key, true)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    isActive
                      ? "bg-[#0F172A] text-white shadow-sm"
                      : "bg-white/88 backdrop-blur-md border border-slate-200/80 text-slate-700 hover:bg-white hover:border-[#0D9488]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isActive
                        ? "bg-[#2DD4BF]"
                        : chip.dotClass || "bg-slate-400"
                    }`}
                  />
                  <span dir={chip.ltr ? "ltr" : undefined}>{chip.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md transition cursor-pointer ${
              autoRotate
                ? "border-[#0D9488] text-[#0F766E] bg-[#CCFBF1]/85"
                : "border-slate-200 bg-white/88 text-[#0F172A]"
            }`}
          >
            {autoRotate ? "إيقاف الدوران" : "تدوير تلقائي"}
          </button>
        </div>

        <div className="px-3 py-1 rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 text-[10.5px] font-medium text-[#475569] shadow-xs w-fit pointer-events-none">
          {isKnee
            ? "اسحب للتدوير 360° • عجلة الماوس للتقريب • انقر على أي جزء للتفاصيل"
            : "اسحب للتدوير 360° • عجلة الماوس للتقريب • انقر على أي فقرة أو قرص للتفاصيل"}
        </div>
      </div>
    </div>
  );
}
