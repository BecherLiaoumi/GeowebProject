const bounds = L.latLngBounds([29.1, 33.5], [33.7, 36.4]);
const map = L.map('map', {
  center: [31.45, 34.80],
  zoom: 8,
  minZoom: 7,
  maxZoom: 13,
  maxBounds: bounds,
  maxBoundsViscosity: 1.0
});

L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

// 1. XYZ Tiles Basemaps
const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
const topo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { attribution: '© Esri' });

// 2. OGC WMS External Layer
const wms = L.tileLayer.wms('https://ahocevar.com/geoserver/wms', {
  layers: 'ne:ne_10m_admin_0_countries', format: 'image/png', transparent: true, opacity: 0.3, attribution: 'OGC WMS: Natural Earth'
});

// 3. Reference Cities
const cities = L.layerGroup([
  ["Jerusalem", 31.7683, 35.2137], ["Tel Aviv", 32.0853, 34.7818], ["Gaza", 31.5017, 34.4668],
  ["Ramallah", 31.9038, 35.2034], ["Haifa", 32.7940, 34.9896], ["Hebron", 31.5326, 35.0998]
].map(c => L.circleMarker([c[1], c[2]], { radius: 4, fillColor: '#0f172a', color: '#fff', weight: 1.5, fillOpacity: 1 }).bindTooltip(c[0]))).addTo(map);

L.control.layers(
  { "OpenStreetMap (XYZ)": osm, "Esri Topo (XYZ)": topo },
  { "Cities": cities, "Regional Borders (OGC WMS)": wms },
  { collapsed: true }
).addTo(map);

const ERAS = [
  { max: 1947, code: "1920", label: "British Mandate (1920–1946)", pal: "~94%", isr: "~6%", pW: 94, iW: 6, desc: "Undivided Mandate territory (~26,320 km²). Jewish land purchases grew from ~2% to ~6%.", wiki: "https://en.wikipedia.org/wiki/Mandatory_Palestine" },
  { max: 1949, code: "1947", label: "UN Partition Plan (Res. 181)", pal: "~45%", isr: "~55%", pW: 45, iW: 55, desc: "UN General Assembly proposed partition into Arab (~45%) and Jewish (~55%) states, plus international Jerusalem.", wiki: "https://en.wikipedia.org/wiki/United_Nations_Partition_Plan_for_Palestine" },
  { max: 1967, code: "1949", label: "1949 Armistice (Green Line)", pal: "~22%", isr: "~78%", pW: 22, iW: 78, desc: "Israel expanded to ~78%; Palestinian land was reduced to the West Bank and Gaza Strip.", wiki: "https://en.wikipedia.org/wiki/1949_Armistice_Agreements" },
  { max: 1995, code: "1967", label: "1967 Six-Day War", pal: "0% (Occupied)", isr: "100% Control", pW: 0, iW: 100, desc: "Israel occupied the West Bank, East Jerusalem, and Gaza Strip (UN Res. 242).", wiki: "https://en.wikipedia.org/wiki/Six-Day_War" },
  { max: 2005, code: "1995", label: "Oslo II Accords", pal: "~22% (Enclaves)", isr: "78% + Area C", pW: 22, iW: 78, desc: "West Bank split into Area C (~60% Israeli control) surrounding Palestinian enclaves (Areas A & B).", wiki: "https://en.wikipedia.org/wiki/Oslo_II_Accord" },
  { max: 2027, code: "2005", label: "Current Status (UN OCHA)", pal: "165+ Enclaves", isr: "78% + Area C", pW: 15, iW: 85, desc: "Post-2005 Gaza disengagement/blockade and fragmented Palestinian enclaves in the West Bank.", wiki: "https://en.wikipedia.org/wiki/Palestinian_enclaves" }
];

const STYLES = {
  Palestinian: { color: "#14532d", weight: 3.5, fillColor: "#22c55e", fillOpacity: 0.50 },
  Israel:      { color: "#1e3a8a", weight: 3.5, fillColor: "#3b82f6", fillOpacity: 0.45 },
  Occupied:    { color: "#7c2d12", weight: 3, dashArray: "5,4", fillColor: "#f97316", fillOpacity: 0.45 },
  Gaza:        { color: "#7f1d1d", weight: 3.5, fillColor: "#ef4444", fillOpacity: 0.60 },
  Default:     { color: "#713f12", weight: 3, fillColor: "#eab308", fillOpacity: 0.55 }
};

function styleFor(cat) {
  if (cat.includes("Palestinian")) return STYLES.Palestinian;
  if (cat.includes("Israel")) return STYLES.Israel;
  if (cat.includes("Occupied") || cat.includes("Area C")) return STYLES.Occupied;
  if (cat.includes("Gaza")) return STYLES.Gaza;
  return STYLES.Default;
}

let features = [], geoLayer = null;

function update(year) {
  const era = ERAS.find(e => year < e.max) || ERAS[ERAS.length - 1];
  document.getElementById('year-badge').textContent = year;
  document.getElementById('era-title').textContent = era.label;
  document.getElementById('pal-pct').textContent = `Palestine: ${era.pal}`;
  document.getElementById('isr-pct').textContent = `Israel: ${era.isr}`;
  document.getElementById('bar-pal').style.width = `${era.pW}%`;
  document.getElementById('bar-isr').style.width = `${era.iW}%`;
  document.getElementById('era-desc').textContent = era.desc;
  document.getElementById('wiki-link').href = era.wiki;

  document.querySelectorAll('.pill').forEach(btn => {
    btn.classList.toggle('active', ERAS.find(e => +btn.dataset.year < e.max)?.code === era.code);
  });

  if (geoLayer) map.removeLayer(geoLayer);
  geoLayer = L.geoJSON(features.filter(f => f.properties.era === era.code), {
    style: f => styleFor(f.properties.category || ""),
    onEachFeature: (f, l) => {
      l.bindPopup(`<strong>${f.properties.entity}</strong><br><small>${f.properties.info}</small>`);
      l.on({
        mouseover: e => e.target.setStyle({ fillOpacity: 0.72, weight: 4.5 }),
        mouseout: e => geoLayer.resetStyle(e.target)
      });
    }
  }).addTo(map);
}

fetch('territories.geojson?v=' + Date.now())
  .then(r => r.json())
  .then(d => { features = d.features; update(1920); });

const slider = document.getElementById('slider');
slider.addEventListener('input', e => update(+e.target.value));

document.querySelectorAll('.pill').forEach(btn => {
  btn.addEventListener('click', () => {
    slider.value = btn.dataset.year;
    update(+btn.dataset.year);
  });
});

const legend = L.control({ position: 'bottomright' });
legend.onAdd = () => {
  const div = L.DomUtil.create('div', 'legend');
  div.innerHTML = `
    <i style="background:#22c55e;border:2px solid #14532d"></i> Palestinian Territory<br>
    <i style="background:#3b82f6;border:2px solid #1e3a8a"></i> Israel / Jewish Land<br>
    <i style="background:#f97316;border:2px dashed #7c2d12"></i> Occupied / Area C<br>
    <i style="background:#ef4444;border:2px solid #7f1d1d"></i> Gaza Strip (Post-2005)<br>
    <i style="background:#eab308;border:2px solid #713f12"></i> UN Zone (1947)
  `;
  return div;
};
legend.addTo(map);
