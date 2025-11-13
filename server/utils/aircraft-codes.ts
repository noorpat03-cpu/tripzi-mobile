/**
 * IATA Aircraft Type Code Mapper
 * Maps 3-letter equipment codes to full aircraft names
 * Source: IATA Aircraft Type Designators
 */

export const AIRCRAFT_CODE_MAP: Record<string, string> = {
  // Boeing Aircraft
  "737": "Boeing 737",
  "738": "Boeing 737-800",
  "739": "Boeing 737-900",
  "73G": "Boeing 737-700",
  "73H": "Boeing 737-800",
  "73J": "Boeing 737-900",
  "73W": "Boeing 737-700",
  "744": "Boeing 747-400",
  "748": "Boeing 747-8",
  "752": "Boeing 757-200",
  "753": "Boeing 757-300",
  "762": "Boeing 767-200",
  "763": "Boeing 767-300",
  "764": "Boeing 767-400",
  "772": "Boeing 777-200",
  "773": "Boeing 777-300",
  "77W": "Boeing 777-300ER",
  "787": "Boeing 787 Dreamliner",
  "788": "Boeing 787-8",
  "789": "Boeing 787-9",
  "78J": "Boeing 787-10",
  
  // Airbus Aircraft
  "319": "Airbus A319",
  "320": "Airbus A320",
  "321": "Airbus A321",
  "32A": "Airbus A320",
  "32B": "Airbus A321",
  "32N": "Airbus A320neo",
  "32Q": "Airbus A321neo",
  "332": "Airbus A330-200",
  "333": "Airbus A330-300",
  "338": "Airbus A330-800neo",
  "339": "Airbus A330-900neo",
  "342": "Airbus A340-200",
  "343": "Airbus A340-300",
  "345": "Airbus A340-500",
  "346": "Airbus A340-600",
  "359": "Airbus A350-900",
  "35K": "Airbus A350-1000",
  "380": "Airbus A380",
  "388": "Airbus A380-800",
  
  // Regional Jets
  "CR7": "Bombardier CRJ-700",
  "CR9": "Bombardier CRJ-900",
  "CRJ": "Bombardier CRJ",
  "E70": "Embraer E170",
  "E75": "Embraer E175",
  "E90": "Embraer E190",
  "E95": "Embraer E195",
  "ERD": "Embraer ERJ-145",
  "ERJ": "Embraer Regional Jet",
  
  // Other Aircraft
  "AT7": "ATR 72",
  "AT5": "ATR 42",
  "DH4": "De Havilland Dash 8-400",
  "DH8": "De Havilland Dash 8",
  "M80": "McDonnell Douglas MD-80",
  "M88": "McDonnell Douglas MD-88",
  "M90": "McDonnell Douglas MD-90",
};

/**
 * Get full aircraft name from IATA code
 * @param code IATA aircraft type code (e.g., "738")
 * @returns Full aircraft name (e.g., "Boeing 737-800") or the code if not found
 */
export function getAircraftName(code: string | undefined | null): string {
  if (!code) return "";
  
  // Clean the code (remove whitespace, uppercase)
  const cleanCode = code.trim().toUpperCase();
  
  // Look up in map
  const fullName = AIRCRAFT_CODE_MAP[cleanCode];
  
  // Return full name if found, otherwise return the code as-is
  return fullName || cleanCode;
}
