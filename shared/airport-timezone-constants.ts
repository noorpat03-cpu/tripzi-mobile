/**
 * Shared Airport Timezone Constants
 * Universal static mapping for 200+ busiest airports worldwide
 * Covers ~90% of commercial flights
 * 
 * Used by:
 * - Frontend: Journey share dialog for client-side duration calculation
 * - Backend: Timezone API service for fast lookups
 * 
 * Source: Standard UTC offsets (does not account for DST)
 * For DST-aware calculations, use the backend timezone API
 */

export const AIRPORT_UTC_OFFSETS: Record<string, number> = {
  // North America (Top 50 airports)
  'ATL': -5, 'LAX': -8, 'ORD': -6, 'DFW': -6, 'DEN': -7,
  'JFK': -5, 'SFO': -8, 'SEA': -8, 'LAS': -8, 'MCO': -5,
  'EWR': -5, 'CLT': -5, 'PHX': -7, 'IAH': -6, 'MIA': -5,
  'BOS': -5, 'MSP': -6, 'FLL': -5, 'DTW': -5, 'PHL': -5,
  'LGA': -5, 'BWI': -5, 'SLC': -7, 'SAN': -8, 'DCA': -5,
  'IAD': -5, 'MDW': -6, 'TPA': -5, 'PDX': -8, 'HNL': -10,
  'YYZ': -5, 'YVR': -8, 'YUL': -5, 'MEX': -6, 'CUN': -5,
  
  // Europe (Top 50 airports)
  'LHR': 0, 'CDG': 1, 'AMS': 1, 'FRA': 1, 'IST': 3,
  'MAD': 1, 'BCN': 1, 'FCO': 1, 'MUC': 1, 'LGW': 0,
  'ORY': 1, 'ZRH': 1, 'VIE': 1, 'CPH': 1, 'DUB': 0,
  'ARN': 1, 'BRU': 1, 'LIS': 0, 'ATH': 2, 'STN': 0,
  'MXP': 1, 'OSL': 1, 'HEL': 2, 'WAW': 1, 'PRG': 1,
  'BUD': 1, 'OTP': 2, 'VCE': 1, 'MAN': 0, 'EDI': 0,
  'GVA': 1, 'NCE': 1, 'HAM': 1, 'BER': 1, 'LYS': 1,
  'NAP': 1, 'BHX': 0, 'GLA': 0, 'LCY': 0, 'STR': 1,
  'SVQ': 1, 'AGP': 1, 'PMI': 1, 'VLC': 1, 'BIL': 1,
  'OPO': 0, 'FAO': 0, 'SOF': 2, 'BUH': 2,
  
  // Middle East & Africa (Top 40 airports)
  'DXB': 4, 'DOH': 3, 'AUH': 4, 'CAI': 2, 'JNB': 2,
  'CMN': 0, 'TLV': 2, 'ADD': 3, 'NBO': 3, 'CPT': 2,
  'KWI': 3, 'BAH': 3, 'AMM': 2, 'RUH': 3, 'JED': 3,
  'MCT': 4, 'DAR': 3, 'LOS': 1, 'ACC': 0, 'ALG': 1,
  'TUN': 1, 'RAK': 0, 'LXR': 2, 'ASW': 2, 'SSH': 2,
  'HRG': 2, 'MBA': 3, 'EBB': 3, 'DUR': 2, 'BEY': 2,
  'ESU': 0, 'TNG': 0, 'SHJ': 4, 'ABJ': 0, 'ORK': 0,
  
  // Asia-Pacific (Top 80 airports)
  'HND': 9, 'PEK': 8, 'HKG': 8, 'PVG': 8, 'SIN': 8,
  'ICN': 9, 'BKK': 7, 'KUL': 8, 'DEL': 5.5, 'CAN': 8,
  'NRT': 9, 'CGK': 7, 'MNL': 8, 'BOM': 5.5, 'SZX': 8,
  'TPE': 8, 'CTU': 8, 'SYD': 10, 'MEL': 10, 'KIX': 9,
  'BLR': 5.5, 'HYD': 5.5, 'MAA': 5.5, 'CCU': 5.5, 'DAC': 6,
  'KTM': 5.75, 'CMB': 5.5, 'RGN': 6.5, 'HAN': 7, 'SGN': 7,
  'PNH': 7, 'BNE': 10, 'PER': 8, 'AKL': 12, 'CHC': 12,
  'CNX': 7, 'HKT': 7, 'DPS': 8, 'SUB': 7, 'CEB': 8,
  'PEN': 8, 'KCH': 8, 'BKI': 8, 'NGO': 9, 'FUK': 9,
  'CTS': 9, 'OKA': 9, 'XIY': 8, 'CKG': 8, 'KMG': 8,
  'TAO': 8, 'CSX': 8, 'WUH': 8, 'NKG': 8, 'HGH': 8,
  'XMN': 8, 'URC': 8, 'LHW': 8, 'GMP': 9, 'MFM': 8,
  'MYD': 6.5, 'DMK': 7, 'KBV': 7, 'USM': 7, 'HDY': 7,
  
  // South America (Top 20 airports)
  'GRU': -3, 'GIG': -3, 'EZE': -3, 'SCL': -4, 'BOG': -5,
  'LIM': -5, 'UIO': -5, 'PTY': -5, 'CCS': -4, 'MVD': -3,
  'ASU': -4, 'CNF': -3, 'BSB': -3, 'SSA': -3, 'FOR': -3,
  'REC': -3, 'CWB': -3, 'POA': -3, 'AEP': -3, 'SDQ': -4,
};

/**
 * Get UTC offset for an airport code
 * Returns null if airport is not in the static mapping
 */
export function getStaticAirportOffset(iataCode: string): number | null {
  const code = iataCode.trim().toUpperCase();
  const offset = AIRPORT_UTC_OFFSETS[code];
  return offset !== undefined ? offset : null;
}
