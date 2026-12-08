const destinations = [
  { name: 'A.I.D.E. Headquarters', aliases: ['aide', 'headquarters'], location: [25, -60], projects: [['A.I.D.E.', 'Audit, Integrate, Delegate, Execute.']] },
  { name: 'Business District', location: [-20, 45], projects: [['TSC Elite Tax Pros', 'Tax professional education.', 'https://pro-tax-space.lovable.app'], ['Elite Credit Assist', 'Credit management tools.', 'https://credit-assist-elite.lovable.app']] },
  { name: 'Entertainment District', location: [5, 140], projects: [['The Merge', 'A virtual venue for music and live entertainment.'], ['TSC Elite Records', 'Artist management and music projects.']] },
  { name: 'Virtual Library', location: [-35, -115], projects: [['John Nebel’s Greatest Dad Jokes', 'Explore the digital, audiobook and print concepts.']] },
  { name: 'Creator Studio', location: [45, 85], projects: [['Homestead Heroes', 'An original children’s series.']] },
  { name: 'Proof Lab', location: [20, 10], projects: [['The PAIL Institute', 'Featured project for pregnancy and infant loss education, professional training, and community support. Platform owner: Nneka Hall’s nonprofit. Build and support partner: TSC Elite Assist AI.']] },
];

// Spread project markers around their district so each project has its own destination.
const projectDestinations = destinations.flatMap(district =>
  district.projects.map((project, index) => ({
    name: project[0],
    location: [
      district.location[0] + (index % 2 === 0 ? 19 : -19),
      district.location[1] + (index % 2 === 0 ? 17 : -17) + Math.floor(index / 2) * 12,
    ],
    projects: [project],
  })),
);
const globeDestinations = [...destinations, ...projectDestinations];

const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const panel = document.querySelector('dialog');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#pause');
const radians = Math.PI / 180;
let longitude = 0, latitude = 0, zoom = 1;
let paused = motion.matches, drag, target, selected, returnView, markers = [];
let time = 0;

function project(lat, lon, radius) {
  const a = lat * radians, b = (lon + longitude) * radians, tilt = latitude * radians;
  const y = Math.sin(a), z = Math.cos(a) * Math.cos(b);
  return { x: radius * Math.cos(a) * Math.sin(b), y: -radius * (y * Math.cos(tilt) + z * Math.sin(tilt)), z: z * Math.cos(tilt) - y * Math.sin(tilt) };
}

function point(x, y, size, color) {
  context.beginPath();
  context.fillStyle = color;
  context.arc(x, y, size, 0, Math.PI * 2);
  context.fill();
}

function draw(now) {
  const elapsed = Math.min(now - time, 35);
  time = now;
  if (target) {
    const difference = ((-target.location[1] - longitude) % 360 + 540) % 360 - 180;
    const tilt = target.location[0] - latitude;
    if (motion.matches || Math.hypot(difference, tilt) < 0.6) {
      longitude = -target.location[1];
      latitude = target.location[0];
      const destination = target;
      target = null;
      open(destination);
    } else {
      const step = 1 - Math.exp(-elapsed / 120);
      longitude += difference * step;
      latitude += tilt * step;
    }
  } else if (!drag && !paused && !motion.matches && !panel.open && !returnView) longitude = (longitude + elapsed * .008) % 360;
  const { width, height } = canvas.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  context.translate(width / 2, height / 2);
  const radius = Math.min(width, height) * .37 * zoom;
  const ocean = context.createRadialGradient(-radius * .3, -radius * .35, 4, 0, 0, radius);
  ocean.addColorStop(0, '#145069');
  ocean.addColorStop(1, '#071422');
  point(0, 0, radius, ocean);
  context.strokeStyle = '#37dcff';
  context.shadowColor = '#04caff';
  context.shadowBlur = 20;
  context.stroke();
  context.shadowBlur = 0;
  for (let a = -84; a <= 84; a += 4) {
    for (let b = -180; b < 180; b += 5) {
      const p = project(a, b, radius);
      if (p.z < 0) continue;
      const grid = a % 12 === 0 || b % 30 === 0;
      const current = Math.sin(b * .045 + (motion.matches || paused ? 0 : now / 850)) * 24;
      point(p.x, p.y, grid ? 1.15 : .7, Math.abs(a - current) < 4 ? '#5deeff' : grid ? '#36778e' : '#275164');
    }
  }
  markers = globeDestinations.flatMap(destination => {
    const p = project(...destination.location, radius);
    if (p.z < .08) return [];
    point(p.x, p.y, destination === selected ? 14 : 9, '#ffbf5455');
    point(p.x, p.y, 4, '#ffd685');
    context.font = 'bold 13px system-ui';
    context.fillStyle = '#fff4d5';
    context.fillText(destination.name, p.x + 9, p.y - 8);
    return [{ destination, x: p.x + width / 2, y: p.y + height / 2 }];
  });
  requestAnimationFrame(draw);
}

function visit(destination) {
  returnView ??= { latitude, longitude, zoom };
  selected = target = destination;
}

function open(destination) {
  document.querySelector('#destination').textContent = destination.name;
  const section = panel.querySelector('section');
  section.replaceChildren(...destination.projects.map(([name, description, url]) => {
    const article = document.createElement('article');
    const heading = document.createElement('h3');
    const detail = document.createElement('p');
    heading.textContent = name;
    detail.textContent = description;
    article.append(heading, detail);
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = 'Open project';
      article.append(link);
    }
    return article;
  }));
  panel.showModal();
}

for (const destination of globeDestinations) {
  const button = document.createElement('button');
  button.textContent = destination.name;
  button.onclick = () => visit(destination);
  document.querySelector('nav').append(button);
}
canvas.onpointerdown = event => {
  if (target) return;
  drag = { x: event.clientX, y: event.clientY, travel: 0 };
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove = event => {
  if (!drag) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  longitude += dx * .4;
  latitude = Math.max(-89, Math.min(89, latitude + dy * .4));
  drag = { x: event.clientX, y: event.clientY, travel: drag.travel + Math.hypot(dx, dy) };
};
canvas.onpointercancel = () => { drag = null; };
canvas.onpointerup = event => {
  if (drag && drag.travel < 6) {
    const box = canvas.getBoundingClientRect();
    const marker = markers.find(({ x, y }) => Math.hypot(x - event.clientX + box.left, y - event.clientY + box.top) < 20);
    if (marker) visit(marker.destination);
  }
  drag = null;
};
document.querySelector('form').onsubmit = event => {
  event.preventDefault();
  const query = event.currentTarget.querySelector('input').value.toLowerCase().replace(/^take me to\s+/, '').trim();
  const destination = query && globeDestinations.find(item => [item.name, ...(item.aliases ?? [])].some(name => name.toLowerCase() === query));
  document.querySelector('output').textContent = destination ? '' : 'Enter a destination or project name.';
  if (destination) visit(destination);
};
document.querySelector('#closer').onclick = () => { zoom = Math.min(1.3, zoom + .1); };
document.querySelector('#farther').onclick = () => { zoom = Math.max(.65, zoom - .1); };
document.querySelector('#reset').onclick = () => { latitude = longitude = 0; zoom = 1; };
function updatePause() {
  pause.disabled = motion.matches;
  pause.textContent = motion.matches ? 'Reduced motion enabled' : paused ? 'Resume rotation' : 'Pause rotation';
}
pause.onclick = () => { paused = !paused; updatePause(); };
motion.addEventListener('change', updatePause);
updatePause();
document.querySelector('#back').onclick = () => panel.close();
panel.onclose = () => {
  ({ latitude, longitude, zoom } = returnView);
  returnView = selected = null;
  paused = true;
  updatePause();
};
requestAnimationFrame(draw);
