const paths = {
  camera: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3zM15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z',
  pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  check: 'M20 6 9 17l-5-5',
  arrow: 'M5 12h14M12 5l7 7-7 7',
  summary: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  drone: 'M9 9h6v6H9zM9 9 6 6M15 9l3-3M9 15l-3 3M15 15l3 3M2 6h8M14 6h8M2 18h8M14 18h8',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v.01M14 20v.01M20 17v4h-3',
  price: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M15.5 9c-.5-1.2-1.7-2-3.5-2-2 0-3.5 1-3.5 2.5S10 12 12 12s3.5 1 3.5 2.5S14 17 12 17c-1.8 0-3-.8-3.5-2M12 5v14',
  box: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3v1a4 4 0 0 0 4 4M17 6h4v1a4 4 0 0 1-4 4M12 14v4M8 21h8M12 18c-2 0-3 1-3 3M12 18c2 0 3 1 3 3',
  building: 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2M17 13h.01M17 17h.01',
  home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  bag: 'M8 3h8l-1.5 4h-5zM9.5 7C6 9 4 12.5 4 16c0 3.5 2.5 5 8 5s8-1.5 8-5c0-3.5-2-7-5.5-9',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21c0-4 3.5-6 8-6s8 2 8 6',
  users: 'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21c0-4 3-6 7-6s7 2 7 6M16 4.5a4 4 0 0 1 0 7M18.5 15.5C21 16.2 22 18 22 21',
  truck: 'M4 17H2V6h12v11H8M14 10h4l4 4v3h-2M16 17h-2M8 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  screen: 'M3 4h18v12H3zM8 21h8M12 16v5',
  search: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0M21 21l-5.7-5.7',
  minus: 'M5 12h14',
  exit: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  close: 'M18 6 6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  tag: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01',
  leaf: 'M20 4C10 4 4 9 4 15c0 3 2 5 5 5 7 0 11-6 11-16ZM4 21c2-6 6-9 10-11',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  print: 'M6 9V3h12v6M6 18H3v-8h18v8h-3M6 14h12v7H6z',
}

export default function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
