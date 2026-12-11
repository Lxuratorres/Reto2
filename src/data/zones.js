export const zones = [
  { name: 'Centro Histórico', point: [10.4236, -75.5518], value: 82, color: '#285c3c' },
  { name: 'Olaya Herrera', point: [10.405, -75.49], value: 68, color: '#528844' },
  { name: 'Manga', point: [10.408, -75.53], value: 54, color: '#528844' },
  { name: 'Bocagrande', point: [10.4, -75.556], value: 36, color: '#e3bd45' },
  { name: 'Crespo', point: [10.446, -75.515], value: 21, color: '#e3bd45' },
]

export const wastePoints = [
  { zone: 'Centro Histórico', type: 'pet', label: 'Botellas PET', coords: [10.425, -75.551], color: '#528844' },
  { zone: 'Bocagrande', type: 'rigido', label: 'Plástico rígido', coords: [10.397, -75.557], color: '#d1aa34' },
  { zone: 'Manga', type: 'empaques', label: 'Bolsas y empaques', coords: [10.407, -75.527], color: '#bd7d42' },
  { zone: 'Crespo', type: 'pet', label: 'Botellas PET', coords: [10.447, -75.519], color: '#528844' },
  { zone: 'Olaya Herrera', type: 'empaques', label: 'Bolsas y empaques', coords: [10.405, -75.491], color: '#bd7d42' },
  { zone: 'Pie de la Popa', type: 'rigido', label: 'Plástico rígido', coords: [10.417, -75.527], color: '#d1aa34' },
  { zone: 'La Boquilla', type: 'pet', label: 'Botellas PET', coords: [10.477, -75.503], color: '#528844' },
  { zone: 'El Pozón', type: 'pet', label: 'Botellas PET', coords: [10.413, -75.47], color: '#528844' },
]

export const mapBounds = [
  [10.2972, -75.65],
  [10.5628, -75.38],
]

export const mapCenter = [10.422, -75.525]
export const wasteMapCenter = [10.431, -75.515]
