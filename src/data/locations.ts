import type { LatLngCoords, ServiceCategory } from '../types.ts';

export interface TravelLocation {
  city: string;
  state: string;
  lat: number;
  lng: number;
  airport: {
    code: string;
    name: string;
  };
  railwayStations: string[];
  busTerminals: string[];
}

/**
 * Curated list of 26 real Indian travel destinations with authentic
 * airports (IATA codes), railway stations (IRCTC codes), and bus terminals.
 * Coordinates are approximate city-center points for map overview pins.
 */
export const TRAVEL_LOCATIONS: TravelLocation[] = [
  {
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.385,
    lng: 78.4867,
    airport: { code: 'HYD', name: 'Rajiv Gandhi Intl Airport' },
    railwayStations: ['Secunderabad Jn (SC)', 'Kacheguda (KCG)', 'Hyderabad Deccan (HYB)', 'Begumpet (BMT)'],
    busTerminals: ['MGBS Imlibun', 'Gachibowli', 'Ameerpet', 'Jubilee Bus Station (JBS)', 'LB Nagar', 'Kukatpally'],
  },
  {
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lng: 77.5946,
    airport: { code: 'BLR', name: 'Kempegowda Intl Airport' },
    railwayStations: ['KSR Bengaluru City (SBC)', 'Yesvantpur Jn (YPR)', 'SMVT Bengaluru (SMVB)', 'Krishnarajapuram (KJM)'],
    busTerminals: ['Majestic (KBS)', 'Hebbal', 'Silk Board', 'Madiwala', 'Electronic City', 'Indiranagar'],
  },
  {
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lng: 72.8777,
    airport: { code: 'BOM', name: 'Chhatrapati Shivaji Maharaj Intl' },
    railwayStations: ['Mumbai Central (MMCT)', 'CSMT Mumbai (CSMT)', 'Dadar (DR)', 'Lokmanya Tilak (LTT)'],
    busTerminals: ['Dadar East', 'Borivali National Park', 'Sion Circle', 'Panvel', 'Chembur'],
  },
  {
    city: 'Goa',
    state: 'Goa',
    lat: 15.4909,
    lng: 73.8278,
    airport: { code: 'GOX', name: 'Manohar Intl Airport (Mopa)' },
    railwayStations: ['Madgaon Jn (MAO)', 'Thivim (THVM)', 'Vasco da Gama (VSG)', 'Karmali (KRMI)'],
    busTerminals: ['Panaji KTC Bus Stand', 'Mapusa Bus Stand', 'Margao KTC', 'Calangute Circle'],
  },
  {
    city: 'Delhi',
    state: 'Delhi NCR',
    lat: 28.6139,
    lng: 77.209,
    airport: { code: 'DEL', name: 'Indira Gandhi Intl Airport' },
    railwayStations: ['New Delhi (NDLS)', 'Hazrat Nizamuddin (NZM)', 'Old Delhi (DLI)', 'Anand Vihar (ANVT)'],
    busTerminals: ['Kashmere Gate ISBT', 'Sarai Kale Khan ISBT', 'Anand Vihar ISBT', 'Dhaula Kuan'],
  },
  {
    city: 'Jaipur',
    state: 'Rajasthan',
    lat: 26.9124,
    lng: 75.7873,
    airport: { code: 'JAI', name: 'Jaipur Intl Airport' },
    railwayStations: ['Jaipur Jn (JP)', 'Gandhinagar Jaipur (GADJ)', 'Durgapura (DPA)'],
    busTerminals: ['Sindhi Camp', '200 Feet Bypass', 'Narayan Singh Circle', 'Sanganer'],
  },
  {
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lng: 80.2707,
    airport: { code: 'MAA', name: 'Chennai Intl Airport' },
    railwayStations: ['Chennai Central (MAS)', 'Chennai Egmore (MS)', 'Tambaram (TBM)'],
    busTerminals: ['Koyambedu CMBT', 'Kilambakkam KCBT', 'Guindy', 'Perungalathur'],
  },
  {
    city: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lng: 88.3639,
    airport: { code: 'CCU', name: 'Netaji Subhas Chandra Bose Intl' },
    railwayStations: ['Howrah Jn (HWH)', 'Sealdah (SDAH)', 'Kolkata Chitpur (KOAA)'],
    busTerminals: ['Esplanade', 'Karunamoyee', 'Babughat', 'Airport Gate 1'],
  },
  {
    city: 'Kochi',
    state: 'Kerala',
    lat: 9.9312,
    lng: 76.2673,
    airport: { code: 'COK', name: 'Cochin Intl Airport' },
    railwayStations: ['Ernakulam Jn (ERS)', 'Ernakulam Town (ERN)', 'Aluva (AWY)'],
    busTerminals: ['Vyttila Mobility Hub', 'Kaloor', 'Aluva Bypass', 'Edappally'],
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lng: 73.8567,
    airport: { code: 'PNQ', name: 'Pune Intl Airport' },
    railwayStations: ['Pune Jn (PUNE)', 'Shivajinagar (SVJR)', 'Hadapsar (HDP)'],
    busTerminals: ['Swargate', 'Wakad', 'Shivajinagar', 'Viman Nagar', 'Katraj'],
  },
  {
    city: 'Ahmedabad',
    state: 'Gujarat',
    lat: 23.0225,
    lng: 72.5714,
    airport: { code: 'AMD', name: 'Sardar Vallabhbhai Patel Intl' },
    railwayStations: ['Ahmedabad Jn (ADI)', 'Sabarmati Jn (SBI)', 'Maninagar (MAN)'],
    busTerminals: ['Geeta Mandir', 'Paldi', 'SG Highway Iskcon', 'CTM Crossroads'],
  },
  {
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.6868,
    lng: 83.2185,
    airport: { code: 'VTZ', name: 'Visakhapatnam Intl Airport' },
    railwayStations: ['Visakhapatnam Jn (VSKP)', 'Duvvada (DVD)', 'Simhachalam (SCM)'],
    busTerminals: ['RTC Complex Dwarka', 'Maddilapalem', 'Gajuwaka', 'NAD Junction'],
  },
  {
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    lat: 16.5062,
    lng: 80.648,
    airport: { code: 'VGA', name: 'Vijayawada Airport (Gannavaram)' },
    railwayStations: ['Vijayawada Jn (BZA)', 'Gunadala (GALA)'],
    busTerminals: ['Pandit Nehru Bus Station', 'Benz Circle', 'Gollapudi', 'Auto Nagar'],
  },
  {
    city: 'Mysuru',
    state: 'Karnataka',
    lat: 12.2958,
    lng: 76.6394,
    airport: { code: 'MYQ', name: 'Mysuru Airport' },
    railwayStations: ['Mysuru Jn (MYS)', 'Chamarajapuram (CMJ)'],
    busTerminals: ['Suburban KSRTC Bus Stand', 'Columbia Asia Circle', 'Infosys Gate'],
  },
  {
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    lat: 11.0168,
    lng: 76.9558,
    airport: { code: 'CJB', name: 'Coimbatore Intl Airport' },
    railwayStations: ['Coimbatore Jn (CBE)', 'Coimbatore North (CBF)', 'Podanur (PTJ)'],
    busTerminals: ['Gandhipuram', 'Omni Bus Stand', 'Ukkadam', 'Peelamedu'],
  },
  {
    city: 'Madurai',
    state: 'Tamil Nadu',
    lat: 9.9252,
    lng: 78.1198,
    airport: { code: 'IXM', name: 'Madurai Airport' },
    railwayStations: ['Madurai Jn (MDU)', 'Koodal Nagar (KON)'],
    busTerminals: ['Mattuthavani (MGR Bus Stand)', 'Periyar', 'Arappalayam'],
  },
  {
    city: 'Thiruvananthapuram',
    state: 'Kerala',
    lat: 8.5241,
    lng: 76.9366,
    airport: { code: 'TRV', name: 'Trivandrum Intl Airport' },
    railwayStations: ['Thiruvananthapuram Central (TVC)', 'Kochuveli (KCVL)'],
    busTerminals: ['Thampanoor Central', 'East Fort', 'Kazhakootam Technopark'],
  },
  {
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    lat: 26.8467,
    lng: 80.9462,
    airport: { code: 'LKO', name: 'Chaudhary Charan Singh Intl' },
    railwayStations: ['Lucknow Charbagh (LKO)', 'Lucknow Jn (LJN)', 'Gomti Nagar (GTNR)'],
    busTerminals: ['Alambagh ISBT', 'Kaiserbagh', 'Kamta Crossing'],
  },
  {
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    lat: 25.3176,
    lng: 82.9739,
    airport: { code: 'VNS', name: 'Lal Bahadur Shastri Intl' },
    railwayStations: ['Varanasi Jn (BSB)', 'Banaras (BSBS)', 'Pt. DD Upadhyaya (DDU)'],
    busTerminals: ['Varanasi Cantt Bus Stand', 'Maldahiya', 'Lanka BHU'],
  },
  {
    city: 'Chandigarh',
    state: 'Chandigarh',
    lat: 30.7333,
    lng: 76.7794,
    airport: { code: 'IXC', name: 'Shaheed Bhagat Singh Intl' },
    railwayStations: ['Chandigarh Jn (CDG)', 'SAS Nagar Mohali (SASN)'],
    busTerminals: ['ISBT Sector 43', 'ISBT Sector 17', 'Tribune Chowk'],
  },
  {
    city: 'Amritsar',
    state: 'Punjab',
    lat: 31.634,
    lng: 74.8723,
    airport: { code: 'ATQ', name: 'Sri Guru Ram Dass Jee Intl' },
    railwayStations: ['Amritsar Jn (ASR)', 'Beas (BEAS)'],
    busTerminals: ['Amritsar ISBT', 'Golden Temple Plaza', 'Hall Gate'],
  },
  {
    city: 'Udaipur',
    state: 'Rajasthan',
    lat: 24.5854,
    lng: 73.7125,
    airport: { code: 'UDR', name: 'Maharana Pratap Airport' },
    railwayStations: ['Udaipur City (UDZ)', 'Rana Pratap Nagar (RPZ)'],
    busTerminals: ['Udiapole Bus Stand', 'Reti Stand', 'Fatehpura'],
  },
  {
    city: 'Indore',
    state: 'Madhya Pradesh',
    lat: 22.7196,
    lng: 75.8577,
    airport: { code: 'IDR', name: 'Devi Ahilya Bai Holkar Airport' },
    railwayStations: ['Indore Jn (INDB)', 'Laxmi Bai Nagar (LMNR)'],
    busTerminals: ['Sarwate Bus Stand', 'Vijay Nagar', 'Teen Imli'],
  },
  {
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    lat: 23.2599,
    lng: 77.4126,
    airport: { code: 'BHO', name: 'Raja Bhoj Airport' },
    railwayStations: ['Rani Kamalapati (RKMP)', 'Bhopal Jn (BPL)'],
    busTerminals: ['ISBT Habibganj', 'Nadra Bus Stand', 'Lalghati'],
  },
  {
    city: 'Nagpur',
    state: 'Maharashtra',
    lat: 21.1458,
    lng: 79.0882,
    airport: { code: 'NAG', name: 'Dr. Babasaheb Ambedkar Intl' },
    railwayStations: ['Nagpur Jn (NGP)', 'Ajni (AJNI)'],
    busTerminals: ['Ganeshpeth CBS', 'Sitabuldi', 'Chatrapati Square'],
  },
  {
    city: 'Bhubaneswar',
    state: 'Odisha',
    lat: 20.2961,
    lng: 85.8245,
    airport: { code: 'BBI', name: 'Biju Patnaik Intl Airport' },
    railwayStations: ['Bhubaneswar (BBS)', 'Cuttack (CTC)'],
    busTerminals: ['Baramunda ISBT', 'Master Canteen', 'Vani Vihar'],
  },
];

export const EXTRA_STOP_COORDS: Record<string, LatLngCoords> = {
  Kurnool: { lat: 15.8281, lng: 78.0373 },
  Anantapur: { lat: 14.6819, lng: 77.6006 },
  Panaji: { lat: 15.4909, lng: 73.8278 },
  Vellore: { lat: 12.9165, lng: 79.1325 },
  Hubballi: { lat: 15.3647, lng: 75.124 },
  Belagavi: { lat: 15.8497, lng: 74.4977 },
  Surat: { lat: 21.1702, lng: 72.8311 },
  Vadodara: { lat: 22.3072, lng: 73.1812 },
  Ratnagiri: { lat: 16.9902, lng: 73.312 },
};

export function findLocation(query: string): TravelLocation | undefined {
  const clean = query.trim().toLowerCase();
  if (!clean) return undefined;
  return TRAVEL_LOCATIONS.find(
    (loc) =>
      loc.city.toLowerCase() === clean ||
      loc.airport.code.toLowerCase() === clean ||
      clean.startsWith(loc.city.toLowerCase())
  );
}

export function getBoardingOptions(city: string, category: ServiceCategory): string[] {
  const loc = findLocation(city);
  if (!loc) return [city];
  if (category === 'flight') {
    return [`${loc.airport.code} · ${loc.airport.name}`];
  }
  if (category === 'train') {
    return loc.railwayStations;
  }
  if (category === 'bus') {
    return loc.busTerminals;
  }
  return [`${loc.city}, ${loc.state}`];
}

export function getLocationSubtitle(loc: TravelLocation, category: ServiceCategory): string {
  if (category === 'flight') {
    return `${loc.airport.code} · ${loc.airport.name}`;
  }
  if (category === 'train') {
    return loc.railwayStations.slice(0, 2).join(' · ');
  }
  if (category === 'bus') {
    return loc.busTerminals.slice(0, 2).join(' · ');
  }
  return `${loc.state} · Stays & hotels`;
}
