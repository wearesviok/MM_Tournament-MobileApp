import type { Team } from '@/data/types';

/**
 * Teams and individual entrants. For individual sports an "entrant" is a
 * player or pair; minors use first name + last initial only.
 */
export const teams: Team[] = [
  // Cricket
  { id: 't-kak-strikers', name: 'Kakkanad Strikers', shortName: 'KKS', color: '#1E5BD8' },
  { id: 't-edp-eagles', name: 'Edappally Eagles', shortName: 'EDE', color: '#C8283A' },
  { id: 't-klr-knights', name: 'Kaloor Knights', shortName: 'KLK', color: '#13804A' },
  { id: 't-vyt-warriors', name: 'Vyttila Warriors', shortName: 'VYW', color: '#7A3BD0' },
  { id: 't-fkc-mariners', name: 'Fort Kochi Mariners', shortName: 'FKM', color: '#0E8AA8' },
  { id: 't-trp-tuskers', name: 'Thrippunithura Tuskers', shortName: 'TRT', color: '#B8651B' },
  { id: 't-alv-royals', name: 'Aluva Royals', shortName: 'ALR', color: '#22407F' },
  { id: 't-plv-panthers', name: 'Palarivattom Panthers', shortName: 'PLP', color: '#2B2B2B' },
  { id: 't-info-titans', name: 'Infopark Titans', shortName: 'IFT', color: '#5B4BC4' },
  { id: 't-mar-blasters', name: 'Marine Blasters', shortName: 'MRB', color: '#A23B72' },
  { id: 't-vyp-kings', name: 'Vypin Kings', shortName: 'VPK', color: '#39704A' },
  { id: 't-cht-xi', name: 'Chottanikkara XI', shortName: 'CHT', color: '#8A4B2A' },
  { id: 't-klm-chargers', name: 'Kalamassery Chargers', shortName: 'KLC', color: '#1F6F8B' },
  { id: 't-mrd-lions', name: 'Maradu Lions', shortName: 'MDL', color: '#9A5B00' },
  { id: 't-chr-stars', name: 'Cheranalloor Stars', shortName: 'CHS', color: '#4A5A8C' },
  { id: 't-kmb-riders', name: 'Kumbalam Riders', shortName: 'KBR', color: '#8C2F39' },
  // Youth cricket (U-14)
  { id: 't-u14-blasters', name: 'Kochi Junior Blasters', shortName: 'KJB', color: '#E0451F' },
  { id: 't-u14-colts', name: 'Edappally Colts', shortName: 'EDC', color: '#1E9E8C' },
  // Football
  { id: 't-blue-waves', name: 'Kochi Blue Waves FC', shortName: 'KBW', color: '#1E5BD8' },
  { id: 't-marine-utd', name: 'Marine Drive United', shortName: 'MDU', color: '#C8283A' },
  { id: 't-panampilly-fc', name: 'Panampilly Pirates FC', shortName: 'PPF', color: '#2B2B2B' },
  { id: 't-harbour-fc', name: 'Fort Kochi Harbour FC', shortName: 'FHF', color: '#0E8AA8' },
  { id: 't-edp-city', name: 'Edappally City FC', shortName: 'ECF', color: '#13804A' },
  { id: 't-kaloor-xi', name: 'Kaloor Stadium XI', shortName: 'KSX', color: '#B8651B' },
  // Youth football (U-17)
  { id: 't-u17-vyttila', name: 'Vyttila Youth FC', shortName: 'VYF', color: '#7A3BD0' },
  { id: 't-u17-aluva', name: 'Aluva Juniors', shortName: 'ALJ', color: '#E0451F' },
  { id: 't-u17-kaloor', name: 'Kaloor Colts FC', shortName: 'KCF', color: '#13804A' },
  { id: 't-u17-edappally', name: 'Edappally Juniors', shortName: 'EDJ', color: '#1E5BD8' },
  { id: 't-u17-palluruthy', name: 'Palluruthy Youth', shortName: 'PAY', color: '#B8651B' },
  { id: 't-u17-tripunithura', name: 'Thrippunithura Academy', shortName: 'TRA', color: '#22407F' },
  // Badminton entrants (U-17 singles: minors)
  { id: 'p-arjun-m', name: 'Arjun M.', shortName: 'ARJ', color: '#22407F', solo: true },
  { id: 'p-rohan-k', name: 'Rohan K.', shortName: 'ROH', color: '#13804A', solo: true },
  { id: 'p-diya-s', name: 'Diya S.', shortName: 'DIY', color: '#C8283A', solo: true },
  { id: 'p-meera-j', name: 'Meera J.', shortName: 'MEE', color: '#7A3BD0', solo: true },
  // Badminton open (adults)
  { id: 'p-anjali-menon', name: 'Anjali Menon', shortName: 'ANJ', color: '#0E8AA8', solo: true },
  { id: 'p-fathima-r', name: 'Fathima Rahman', shortName: 'FAT', color: '#B8651B', solo: true },
  // Pickleball doubles (adults)
  { id: 'd-thomas-nair', name: 'Thomas / Nair', shortName: 'T/N', color: '#1E5BD8' },
  { id: 'd-varghese-pillai', name: 'Varghese / Pillai', shortName: 'V/P', color: '#E0451F' },
  { id: 'd-kurian-das', name: 'Kurian / Das', shortName: 'K/D', color: '#13804A' },
  { id: 'd-joseph-iyer', name: 'Joseph / Iyer', shortName: 'J/I', color: '#7A3BD0' },
];

export const teamById = (id: string): Team =>
  teams.find((t) => t.id === id) ?? { id, name: 'TBD', shortName: 'TBD', color: '#A9B1C5' };
