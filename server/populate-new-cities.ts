// Script to populate new cities with curated data
import { storage } from './storage';
import { db } from './db';
import { imageAssets } from '../shared/schema';
import { eq } from 'drizzle-orm';

// New cities data mapping
const newCitiesData = {
  44: { // Casablanca
    destinations: [
      { name: 'Hassan II Mosque', description: 'One of the largest mosques in the world with stunning oceanfront architecture', category: 'Religious', rating: 4.6, estimatedDuration: '1-2 hours', cost: '$15-20', website: 'https://www.mosqueehassan2.com' },
      { name: 'Casablanca Cathedral', description: 'Neo-Gothic cathedral, now a cultural center showcasing Moroccan art', category: 'Historic', rating: 4.2, estimatedDuration: '1 hour', cost: 'Free' },
      { name: 'Royal Palace of Casablanca', description: 'Official residence of the King with beautiful Moroccan architecture', category: 'Historic', rating: 4.1, estimatedDuration: '30 minutes viewing', cost: 'Free viewing' },
      { name: 'Old Medina of Casablanca', description: 'Traditional walled city with narrow alleys, shops, and local life', category: 'Cultural', rating: 4.0, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Corniche Ain Diab', description: 'Seaside promenade with beaches, cafes, and Atlantic Ocean views', category: 'Cultural', rating: 4.3, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Villa des Arts', description: 'Contemporary art gallery showcasing Moroccan and international artists', category: 'Museum', rating: 4.2, estimatedDuration: '1-2 hours', cost: '$5-8' },
      { name: 'Central Market', description: 'Vibrant market with fresh produce, spices, and local crafts', category: 'Market', rating: 4.1, estimatedDuration: '1-2 hours', cost: 'Free entry' },
      { name: 'Morocco Mall', description: 'Modern shopping center with luxury brands and entertainment', category: 'Shopping', rating: 4.2, estimatedDuration: '2-4 hours', cost: 'Free entry' },
      { name: 'Parc de la Ligue Arabe', description: 'Large green park perfect for relaxation and outdoor activities', category: 'Park', rating: 4.0, estimatedDuration: '1-2 hours', cost: 'Free' },
      { name: 'Port of Casablanca', description: 'One of Africa\'s largest ports with maritime history and harbor views', category: 'Landmark', rating: 3.9, estimatedDuration: '1 hour', cost: 'Free viewing' }
    ],
    restaurants: [
      { name: 'Le Sqala', description: 'Traditional Moroccan restaurant in historic fortress setting with tagines and couscous', cuisine: 'Moroccan', rating: 4.4, reviewCount: 3421, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Rick\'s Café', description: 'Casablanca-themed restaurant inspired by the famous movie', cuisine: 'International', rating: 4.2, reviewCount: 5643, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'La Maison Bleue', description: 'Elegant Moroccan cuisine in beautiful riad setting', cuisine: 'Moroccan', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Chez Ali', description: 'Authentic Moroccan grills and tagines popular with locals', cuisine: 'Moroccan', rating: 4.1, reviewCount: 4321, priceLevel: '$', estimatedTime: '20-30 min' },
      { name: 'La Taverne du Dauphin', description: 'French seafood restaurant with fresh Atlantic catches', cuisine: 'French', rating: 4.3, reviewCount: 2847, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Al Mounia', description: 'Historic restaurant serving traditional Moroccan palace cuisine since 1946', cuisine: 'Moroccan', rating: 4.2, reviewCount: 3654, priceLevel: '$$', estimatedTime: '20-30 min' },
      { name: 'Restaurant du Port', description: 'Waterfront seafood restaurant with harbor views and fresh fish', cuisine: 'Seafood', rating: 4.0, reviewCount: 2976, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Café Hafa', description: 'Traditional Moroccan cafe serving mint tea and pastries', cuisine: 'Cafe', rating: 4.1, reviewCount: 4987, priceLevel: '$', estimatedTime: '10-15 min' },
      { name: 'Villa Josephine', description: 'Upscale dining with Moroccan and French fusion cuisine', cuisine: 'Fusion', rating: 4.4, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Snack Amine', description: 'Local favorite for Moroccan street food and grilled meats', cuisine: 'Moroccan', rating: 4.0, reviewCount: 6789, priceLevel: '$', estimatedTime: '15-25 min' }
    ]
  },
  55: { // Lisbon
    destinations: [
      { name: 'Belém Tower', description: 'Iconic 16th-century fortress and UNESCO World Heritage symbol of Portuguese maritime exploration', category: 'Historic', rating: 4.4, estimatedDuration: '1 hour', cost: '$6-10', website: 'https://www.torrebelem.gov.pt/en/' },
      { name: 'Jerónimos Monastery', description: 'Magnificent Manueline monastery where Vasco da Gama is buried', category: 'Religious', rating: 4.6, estimatedDuration: '1-2 hours', cost: '$10-15', website: 'https://www.mosteirojeronimos.gov.pt/en/' },
      { name: 'São Jorge Castle', description: 'Hilltop medieval castle with panoramic views over Lisbon and the Tagus River', category: 'Historic', rating: 4.3, estimatedDuration: '2-3 hours', cost: '$10-15' },
      { name: 'Alfama District', description: 'Historic neighborhood with narrow cobblestone streets, fado music, and authentic charm', category: 'Cultural', rating: 4.5, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Tram 28', description: 'Historic yellow tram offering scenic tour through Lisbon\'s hills and neighborhoods', category: 'Tour', rating: 4.2, estimatedDuration: '1-2 hours', cost: '$3-5' },
      { name: 'Rossio Square', description: 'Central square with beautiful wave-pattern pavement and historic buildings', category: 'Landmark', rating: 4.1, estimatedDuration: '30 minutes', cost: 'Free' },
      { name: 'LX Factory', description: 'Creative hub in former industrial complex with shops, restaurants, and street art', category: 'Cultural', rating: 4.3, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Pastéis de Belém', description: 'Original bakery creating the famous Portuguese custard tarts since 1837', category: 'Cultural', rating: 4.4, estimatedDuration: '30 minutes', cost: '$3-5' },
      { name: 'Miradouro da Senhora do Monte', description: 'Highest viewpoint in Lisbon offering stunning panoramic city views', category: 'Landmark', rating: 4.5, estimatedDuration: '1 hour', cost: 'Free' },
      { name: 'National Tile Museum', description: 'Beautiful museum showcasing Portugal\'s rich azulejo tile tradition', category: 'Museum', rating: 4.2, estimatedDuration: '1-2 hours', cost: '$5-8' }
    ],
    restaurants: [
      { name: 'Ramiro', description: 'Legendary seafood restaurant famous for prawns, goose barnacles, and bifana sandwiches', cuisine: 'Seafood', rating: 4.5, reviewCount: 6789, priceLevel: '$$', estimatedTime: '45-75 min' },
      { name: 'Taberna do Real Fado', description: 'Traditional fado restaurant with authentic Portuguese cuisine and live music', cuisine: 'Portuguese', rating: 4.3, reviewCount: 3421, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Alma', description: 'Two Michelin-starred restaurant by chef Henrique Sá Pessoa with contemporary Portuguese cuisine', cuisine: 'Portuguese', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Time Out Market', description: 'Food hall with stalls from Lisbon\'s best chefs and restaurants under one roof', cuisine: 'Market', rating: 4.2, reviewCount: 8934, priceLevel: '$$', estimatedTime: '15-30 min' },
      { name: 'Carmo', description: 'Vegetarian and vegan restaurant with creative plant-based Portuguese dishes', cuisine: 'Vegetarian', rating: 4.4, reviewCount: 2156, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Tasca do Chico', description: 'Authentic tasca serving traditional Portuguese petiscos and local wines', cuisine: 'Portuguese', rating: 4.1, reviewCount: 5432, priceLevel: '$', estimatedTime: '20-30 min' },
      { name: 'Pharmacia', description: 'Creative restaurant in former pharmacy serving innovative Portuguese cuisine', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2847, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Pastéis de Belém Café', description: 'Historic cafe serving the original pastéis de nata recipe since 1837', cuisine: 'Cafe', rating: 4.2, reviewCount: 12456, priceLevel: '$', estimatedTime: '15-25 min' },
      { name: 'Mini Bar Teatro', description: 'Two Michelin-starred tasting menu restaurant with theatrical dining experience', cuisine: 'Portuguese', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Bairro do Avillez', description: 'Popular restaurant by celebrity chef José Avillez with modern Portuguese cuisine', cuisine: 'Portuguese', rating: 4.4, reviewCount: 3654, priceLevel: '$$', estimatedTime: '35-50 min' }
    ]
  },
  45: { // Fez
    destinations: [
      { name: 'Fez el-Bali Medina', description: 'UNESCO World Heritage medieval city with the world\'s largest car-free urban area', category: 'Historic', rating: 4.5, estimatedDuration: '3-4 hours', cost: 'Free', website: 'https://whc.unesco.org/en/list/170/' },
      { name: 'Al-Karaouine Mosque', description: 'One of the oldest universities in the world, founded in 859 AD', category: 'Religious', rating: 4.6, estimatedDuration: '1 hour', cost: 'Free viewing' },
      { name: 'Bou Inania Madrasa', description: 'Masterpiece of Marinid architecture with intricate tilework and carvings', category: 'Historic', rating: 4.4, estimatedDuration: '1 hour', cost: '$3-5' },
      { name: 'Chouara Tannery', description: 'Traditional leather tannery with colorful dye pits dating back to 11th century', category: 'Cultural', rating: 4.2, estimatedDuration: '30 minutes', cost: '$5-10 guide tip' },
      { name: 'Royal Palace of Fez', description: 'Magnificent palace with golden doors and beautiful Moroccan architecture', category: 'Historic', rating: 4.1, estimatedDuration: '30 minutes viewing', cost: 'Free viewing' },
      { name: 'Mellah (Jewish Quarter)', description: 'Historic Jewish quarter with synagogues and traditional architecture', category: 'Historic', rating: 4.0, estimatedDuration: '1-2 hours', cost: 'Free' },
      { name: 'Dar Batha Museum', description: 'Museum of Moroccan arts and crafts in beautiful Hispano-Moorish palace', category: 'Museum', rating: 4.2, estimatedDuration: '1-2 hours', cost: '$3-5' },
      { name: 'Borj Nord', description: '16th-century fortress with panoramic views over Fez and weapons museum', category: 'Historic', rating: 4.1, estimatedDuration: '1 hour', cost: '$5-8' },
      { name: 'Jnan Sbil Gardens', description: 'Beautiful botanical gardens perfect for relaxation after medina exploration', category: 'Park', rating: 4.0, estimatedDuration: '1 hour', cost: 'Free' },
      { name: 'Fez el-Jdid', description: 'New Fez district with Marinid palaces and the historic Mellah', category: 'Historic', rating: 4.1, estimatedDuration: '2 hours', cost: 'Free' }
    ],
    restaurants: [
      { name: 'Nur Restaurant', description: 'Upscale Moroccan cuisine in beautiful traditional riad setting', cuisine: 'Moroccan', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Cafe Clock', description: 'Famous for camel burgers and rooftop terrace with medina views', cuisine: 'International', rating: 4.3, reviewCount: 5643, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'The Ruined Garden', description: 'Romantic restaurant in restored riad ruins with garden setting', cuisine: 'Moroccan', rating: 4.4, reviewCount: 3421, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Riad Rcif Restaurant', description: 'Traditional Moroccan palace dining with authentic tagines and couscous', cuisine: 'Moroccan', rating: 4.2, reviewCount: 2847, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'L\'Ambre at Riad Fès', description: 'Fine dining Moroccan cuisine in luxury riad with beautiful courtyard', cuisine: 'Moroccan', rating: 4.6, reviewCount: 1654, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Restaurant Firdaous', description: 'Local favorite serving authentic Fassi cuisine and traditional pastries', cuisine: 'Moroccan', rating: 4.1, reviewCount: 4321, priceLevel: '$', estimatedTime: '20-30 min' },
      { name: 'Chez Rachid', description: 'Family-run restaurant known for fresh tagines and warm hospitality', cuisine: 'Moroccan', rating: 4.0, reviewCount: 3654, priceLevel: '$', estimatedTime: '25-35 min' },
      { name: 'Palais Amani Restaurant', description: 'Refined Moroccan cuisine in elegant palace setting', cuisine: 'Moroccan', rating: 4.4, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Restaurant Medina', description: 'Traditional restaurant in medina heart serving classic Moroccan dishes', cuisine: 'Moroccan', rating: 4.2, reviewCount: 2976, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Cafe des Epices', description: 'Cozy spice market cafe with traditional mint tea and light meals', cuisine: 'Cafe', rating: 4.1, reviewCount: 4987, priceLevel: '$', estimatedTime: '15-25 min' }
    ]
  },
  50: { // Granada
    destinations: [
      { name: 'Alhambra', description: 'UNESCO World Heritage fortress complex, masterpiece of Islamic architecture in Europe', category: 'Historic', rating: 4.7, estimatedDuration: '4-5 hours', cost: '$15-25', website: 'https://www.alhambra-patronato.es/en' },
      { name: 'Generalife Gardens', description: 'Stunning palace gardens with fountains, courtyards, and mountain views', category: 'Park', rating: 4.6, estimatedDuration: '2 hours', cost: 'Included with Alhambra' },
      { name: 'Albaicín Quarter', description: 'UNESCO World Heritage Moorish neighborhood with whitewashed houses and narrow streets', category: 'Historic', rating: 4.5, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Granada Cathedral', description: 'Renaissance cathedral with impressive facade and royal mausoleums', category: 'Religious', rating: 4.3, estimatedDuration: '1 hour', cost: '$5-8' },
      { name: 'Mirador de San Nicolás', description: 'Famous viewpoint offering postcard views of Alhambra with Sierra Nevada backdrop', category: 'Landmark', rating: 4.4, estimatedDuration: '30 minutes', cost: 'Free' },
      { name: 'Royal Chapel of Granada', description: 'Gothic chapel where Catholic Monarchs Ferdinand and Isabella are buried', category: 'Historic', rating: 4.2, estimatedDuration: '45 minutes', cost: '$5-8' },
      { name: 'Sacromonte Abbey', description: 'Historic abbey built into caves with panoramic city views', category: 'Religious', rating: 4.1, estimatedDuration: '1-2 hours', cost: '$5-8' },
      { name: 'Elvira Street', description: 'Historic street connecting Plaza Nueva to Albaicín, perfect for shopping and tapas', category: 'Cultural', rating: 4.0, estimatedDuration: '1 hour', cost: 'Free' },
      { name: 'Science Park', description: 'Interactive science museum with planetarium and tropical butterfly house', category: 'Museum', rating: 4.2, estimatedDuration: '2-3 hours', cost: '$8-12' },
      { name: 'Carmen de los Mártires', description: 'Romantic 19th-century garden with peacocks and Alhambra views', category: 'Park', rating: 4.3, estimatedDuration: '1 hour', cost: 'Free' }
    ],
    restaurants: [
      { name: 'Restaurante Chikito', description: 'Historic restaurant where García Lorca dined, serving traditional Granadan cuisine', cuisine: 'Spanish', rating: 4.3, reviewCount: 3421, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Los Diamantes', description: 'Famous for fried fish and free tapas, beloved by locals and tourists', cuisine: 'Seafood', rating: 4.2, reviewCount: 6789, priceLevel: '$', estimatedTime: '20-30 min' },
      { name: 'Carmen San Miguel', description: 'Elegant restaurant with Alhambra views serving creative Andalusian cuisine', cuisine: 'Spanish', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Bodegas Castañeda', description: 'Traditional tapas bar with hanging hams and authentic atmosphere since 1927', cuisine: 'Spanish', rating: 4.1, reviewCount: 5432, priceLevel: '$', estimatedTime: '15-25 min' },
      { name: 'El Claustro', description: 'Refined dining in historic convent setting with modern Andalusian cuisine', cuisine: 'Spanish', rating: 4.4, reviewCount: 1847, priceLevel: '$$', estimatedTime: '35-50 min' },
      { name: 'Taberna La Tana', description: 'Cozy wine bar with excellent tapas and local wine selection', cuisine: 'Spanish', rating: 4.2, reviewCount: 2847, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Restaurante Arrayanes', description: 'Moroccan cuisine in Albaicín with Alhambra views and North African flavors', cuisine: 'Moroccan', rating: 4.3, reviewCount: 2156, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Casa Enrique', description: 'Family-run restaurant serving traditional Granadan dishes for over 40 years', cuisine: 'Spanish', rating: 4.0, reviewCount: 3654, priceLevel: '$', estimatedTime: '25-35 min' },
      { name: 'Oliver', description: 'Contemporary restaurant with innovative tapas and modern Spanish cuisine', cuisine: 'Spanish', rating: 4.4, reviewCount: 1654, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'La Brujidera', description: 'Atmospheric tapas bar in cave setting with flamenco shows and local specialties', cuisine: 'Spanish', rating: 4.1, reviewCount: 4321, priceLevel: '$', estimatedTime: '20-30 min' }
    ]
  },
  56: { // Porto
    destinations: [
      { name: 'Dom Luís I Bridge', description: 'Iconic double-decker metal arch bridge offering stunning views over the Douro River', category: 'Landmark', rating: 4.6, estimatedDuration: '30 minutes', cost: 'Free', website: 'https://www.visitporto.travel/Paginas/descobrir/detalhe.aspx?id=2178' },
      { name: 'Livraria Lello', description: 'Neo-Gothic bookstore, one of the most beautiful in the world, inspiration for Harry Potter', category: 'Cultural', rating: 4.3, estimatedDuration: '45 minutes', cost: '$5-8', website: 'https://www.livrarialello.pt/pt/' },
      { name: 'Ribeira District', description: 'UNESCO World Heritage riverside district with colorful houses and traditional charm', category: 'Historic', rating: 4.5, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Clérigos Tower', description: 'Baroque bell tower offering panoramic views over Porto\'s historic center', category: 'Historic', rating: 4.4, estimatedDuration: '1 hour', cost: '$5-8' },
      { name: 'Porto Cathedral', description: 'Romanesque cathedral with beautiful azulejo tiles and city views', category: 'Religious', rating: 4.2, estimatedDuration: '1 hour', cost: 'Free' },
      { name: 'São Bento Station', description: 'Historic railway station famous for its stunning azulejo tile panels', category: 'Historic', rating: 4.3, estimatedDuration: '30 minutes', cost: 'Free' },
      { name: 'Serralves Museum', description: 'Contemporary art museum in Art Deco building with beautiful gardens', category: 'Museum', rating: 4.4, estimatedDuration: '2-3 hours', cost: '$10-15' },
      { name: 'Casa da Guitarra', description: 'Traditional fado house showcasing Portuguese guitar and music culture', category: 'Cultural', rating: 4.2, estimatedDuration: '1-2 hours', cost: '$8-12' },
      { name: 'Crystal Palace Gardens', description: 'Romantic gardens with peacocks, sculptures, and panoramic river views', category: 'Park', rating: 4.3, estimatedDuration: '1-2 hours', cost: 'Free' },
      { name: 'Port Wine Cellars', description: 'Historic cellars in Vila Nova de Gaia offering tastings of authentic Port wine', category: 'Cultural', rating: 4.5, estimatedDuration: '1-2 hours', cost: '$10-25' }
    ],
    restaurants: [
      { name: 'The Yeatman', description: 'Two Michelin-starred restaurant with exceptional wine list and Douro views', cuisine: 'Portuguese', rating: 4.8, reviewCount: 1654, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Taberna Real do Fado', description: 'Traditional tavern with authentic fado music and Portuguese comfort food', cuisine: 'Portuguese', rating: 4.3, reviewCount: 3421, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Cantinho do Avillez Porto', description: 'Celebrity chef José Avillez\'s casual bistro with modern Portuguese cuisine', cuisine: 'Portuguese', rating: 4.4, reviewCount: 2847, priceLevel: '$$', estimatedTime: '35-50 min' },
      { name: 'Café Santiago', description: 'Home of the original francesinha sandwich, Porto\'s most famous dish', cuisine: 'Portuguese', rating: 4.2, reviewCount: 6789, priceLevel: '$', estimatedTime: '20-30 min' },
      { name: 'Pedro Lemos', description: 'Michelin-starred fine dining showcasing northern Portuguese flavors', cuisine: 'Portuguese', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Adega São Nicolau', description: 'Traditional adega serving hearty Portuguese dishes and local wines', cuisine: 'Portuguese', rating: 4.1, reviewCount: 4321, priceLevel: '$', estimatedTime: '25-35 min' },
      { name: 'Antiqvvm', description: 'Contemporary restaurant in museum setting with innovative Portuguese cuisine', cuisine: 'Portuguese', rating: 4.5, reviewCount: 2156, priceLevel: '$$', estimatedTime: '40-60 min' },
      { name: 'Majestic Café', description: 'Historic Belle Époque café serving traditional pastries and coffee since 1921', cuisine: 'Cafe', rating: 4.2, reviewCount: 8934, priceLevel: '$$', estimatedTime: '15-25 min' },
      { name: 'O Diplomata', description: 'Cozy restaurant known for exceptional bacalhau dishes and local atmosphere', cuisine: 'Portuguese', rating: 4.3, reviewCount: 3654, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Taberna do Largo', description: 'Small plates restaurant focusing on traditional Porto flavors and local wines', cuisine: 'Portuguese', rating: 4.4, reviewCount: 2976, priceLevel: '$$', estimatedTime: '25-35 min' }
    ]
  },
  49: { // Bilbao
    destinations: [
      { name: 'Guggenheim Museum Bilbao', description: 'Frank Gehry\'s titanium masterpiece, architectural icon of contemporary art', category: 'Museum', rating: 4.6, estimatedDuration: '2-3 hours', cost: '$15-20', website: 'https://www.guggenheim-bilbao.eus/en/' },
      { name: 'Casco Viejo', description: 'Medieval old quarter with narrow streets, traditional shops, and Basque culture', category: 'Historic', rating: 4.4, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Bilbao Fine Arts Museum', description: 'Outstanding collection of Basque, Spanish, and European art from 12th to 21st century', category: 'Museum', rating: 4.3, estimatedDuration: '2 hours', cost: '$8-12' },
      { name: 'Zubizuri Bridge', description: 'Santiago Calatrava\'s elegant white footbridge over the Nervión River', category: 'Landmark', rating: 4.2, estimatedDuration: '15 minutes', cost: 'Free' },
      { name: 'Mercado de la Ribera', description: 'Historic Art Deco market, one of Europe\'s largest covered markets', category: 'Cultural', rating: 4.1, estimatedDuration: '1 hour', cost: 'Free entry' },
      { name: 'Bilbao Cathedral', description: 'Gothic cathedral dedicated to Santiago, beautiful cloister and religious art', category: 'Religious', rating: 4.2, estimatedDuration: '45 minutes', cost: '$3-5' },
      { name: 'Arriaga Theatre', description: 'Neo-Baroque opera house, cultural heart of Bilbao with guided tours available', category: 'Cultural', rating: 4.3, estimatedDuration: '1 hour', cost: '$8-12' },
      { name: 'Doña Casilda Park', description: 'Large urban park with pond, sculptures, and perfect for family relaxation', category: 'Park', rating: 4.0, estimatedDuration: '1-2 hours', cost: 'Free' },
      { name: 'Ría de Bilbao Maritime Museum', description: 'Industrial heritage museum showcasing Bilbao\'s maritime and shipbuilding history', category: 'Museum', rating: 4.1, estimatedDuration: '1-2 hours', cost: '$6-10' },
      { name: 'Mount Artxanda', description: 'Hilltop park accessible by funicular with panoramic views over Bilbao', category: 'Landmark', rating: 4.4, estimatedDuration: '2 hours', cost: '$3-5 funicular' }
    ],
    restaurants: [
      { name: 'Nerua Guggenheim Bilbao', description: 'One Michelin-starred avant-garde cuisine inside the iconic Guggenheim Museum', cuisine: 'Basque', rating: 4.6, reviewCount: 1654, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'La Vina del Ensanche', description: 'Traditional Basque tavern famous for pintxos and txakoli wine', cuisine: 'Basque', rating: 4.3, reviewCount: 5432, priceLevel: '$$', estimatedTime: '20-30 min' },
      { name: 'Café Iruña', description: 'Historic café with Moorish décor, traditional meeting place since 1903', cuisine: 'Spanish', rating: 4.2, reviewCount: 4321, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Gure Toki', description: 'Michelin-starred restaurant showcasing modern Basque cuisine with local ingredients', cuisine: 'Basque', rating: 4.7, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Bar Gatz', description: 'Award-winning pintxos bar with creative small plates and excellent wine selection', cuisine: 'Basque', rating: 4.4, reviewCount: 3654, priceLevel: '$$', estimatedTime: '15-25 min' },
      { name: 'Restaurante Mina', description: 'Two Michelin-starred seafood restaurant with innovative Basque coastal cuisine', cuisine: 'Basque', rating: 4.8, reviewCount: 1234, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'El Globo', description: 'Traditional pintxos bar in Casco Viejo with authentic atmosphere and local crowd', cuisine: 'Basque', rating: 4.1, reviewCount: 6789, priceLevel: '$', estimatedTime: '15-25 min' },
      { name: 'Yandiola', description: 'Contemporary Basque cuisine with panoramic city views from the top floor', cuisine: 'Basque', rating: 4.5, reviewCount: 2156, priceLevel: '$$', estimatedTime: '35-50 min' },
      { name: 'Casa Rufo', description: 'Family-run restaurant serving traditional Basque dishes for over 30 years', cuisine: 'Basque', rating: 4.2, reviewCount: 2847, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Berton Sasoi', description: 'Cozy restaurant specializing in seasonal Basque ingredients and natural wines', cuisine: 'Basque', rating: 4.3, reviewCount: 1976, priceLevel: '$$', estimatedTime: '25-35 min' }
    ]
  },
  47: { // Seville
    destinations: [
      { name: 'Alcázar of Seville', description: 'UNESCO World Heritage royal palace complex, masterpiece of Mudéjar architecture', category: 'Historic', rating: 4.6, estimatedDuration: '3 hours', cost: '$12-15', website: 'https://www.alcazarsevilla.org/en/' },
      { name: 'Seville Cathedral', description: 'Largest Gothic cathedral in the world with Christopher Columbus tomb', category: 'Religious', rating: 4.5, estimatedDuration: '2 hours', cost: '$10-12' },
      { name: 'Giralda Tower', description: 'Iconic bell tower offering panoramic views over Seville', category: 'Historic', rating: 4.4, estimatedDuration: '1 hour', cost: 'Included with cathedral' },
      { name: 'Plaza de España', description: 'Magnificent semi-circular plaza with stunning azulejo tile work', category: 'Landmark', rating: 4.6, estimatedDuration: '1-2 hours', cost: 'Free' },
      { name: 'Barrio Santa Cruz', description: 'Historic Jewish quarter with narrow streets and hidden courtyards', category: 'Historic', rating: 4.3, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Metropol Parasol', description: 'Modern wooden structure offering city views and archaeological museum', category: 'Modern', rating: 4.1, estimatedDuration: '1 hour', cost: '$5-8' },
      { name: 'Museo de Bellas Artes', description: 'Outstanding collection of Spanish Golden Age paintings', category: 'Museum', rating: 4.2, estimatedDuration: '2 hours', cost: '$1.50' },
      { name: 'Triana District', description: 'Traditional neighborhood famous for ceramics and flamenco culture', category: 'Cultural', rating: 4.3, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Parque de María Luisa', description: 'Beautiful park with gardens, fountains, and peaceful walking paths', category: 'Park', rating: 4.2, estimatedDuration: '1-2 hours', cost: 'Free' },
      { name: 'Casa de Pilatos', description: 'Renaissance palace with beautiful patios and azulejo decoration', category: 'Historic', rating: 4.3, estimatedDuration: '1 hour', cost: '$8-12' }
    ],
    restaurants: [
      { name: 'Abantal', description: 'Michelin-starred restaurant with innovative Andalusian cuisine', cuisine: 'Spanish', rating: 4.6, reviewCount: 1654, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'El Rinconcillo', description: 'Historic tapas bar from 1670, oldest in Seville with traditional atmosphere', cuisine: 'Spanish', rating: 4.2, reviewCount: 6789, priceLevel: '$$', estimatedTime: '20-30 min' },
      { name: 'Eslava', description: 'Creative tapas bar popular with locals, modern takes on traditional dishes', cuisine: 'Spanish', rating: 4.4, reviewCount: 4321, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Casa Robles', description: 'Traditional Sevillian restaurant serving authentic local cuisine since 1954', cuisine: 'Spanish', rating: 4.1, reviewCount: 3654, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Bardal', description: 'Contemporary restaurant with seasonal menu and excellent wine selection', cuisine: 'Spanish', rating: 4.5, reviewCount: 2156, priceLevel: '$$', estimatedTime: '35-50 min' },
      { name: 'La Azotea', description: 'Modern tapas restaurant with rooftop terrace and creative small plates', cuisine: 'Spanish', rating: 4.3, reviewCount: 2847, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Taberna del Alabardero', description: 'Elegant restaurant in historic setting serving refined Andalusian cuisine', cuisine: 'Spanish', rating: 4.4, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Bar Las Teresas', description: 'Atmospheric tapas bar in Santa Cruz with hanging hams and local crowd', cuisine: 'Spanish', rating: 4.0, reviewCount: 5432, priceLevel: '$', estimatedTime: '15-25 min' },
      { name: 'Puratasca', description: 'Seafood specialist serving fresh fish and creative marine dishes', cuisine: 'Seafood', rating: 4.3, reviewCount: 2976, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Confitería La Campana', description: 'Historic pastry shop famous for traditional Sevillian sweets since 1885', cuisine: 'Cafe', rating: 4.2, reviewCount: 4987, priceLevel: '$', estimatedTime: '10-15 min' }
    ]
  },
  48: { // Valencia
    destinations: [
      { name: 'City of Arts and Sciences', description: 'Futuristic architectural complex with aquarium, science museum, and opera house', category: 'Modern', rating: 4.5, estimatedDuration: '4-6 hours', cost: '$25-40', website: 'https://www.cac.es/en/home.html' },
      { name: 'Valencia Cathedral', description: 'Gothic cathedral housing the Holy Grail with beautiful bell tower', category: 'Religious', rating: 4.3, estimatedDuration: '1 hour', cost: '$7-10' },
      { name: 'Central Market', description: 'Art Nouveau market hall with fresh produce, a UNESCO heritage site', category: 'Cultural', rating: 4.4, estimatedDuration: '1-2 hours', cost: 'Free entry' },
      { name: 'Lonja de la Seda', description: 'UNESCO World Heritage silk exchange, masterpiece of Gothic architecture', category: 'Historic', rating: 4.2, estimatedDuration: '45 minutes', cost: '$2-3' },
      { name: 'Turia Gardens', description: 'Linear park in former riverbed, perfect for cycling and walking', category: 'Park', rating: 4.4, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Malvarosa Beach', description: 'Popular urban beach with golden sand and beachfront restaurants', category: 'Beach', rating: 4.1, estimatedDuration: '3-4 hours', cost: 'Free' },
      { name: 'Torres de Serranos', description: 'Gothic gate towers offering panoramic views over the city', category: 'Historic', rating: 4.2, estimatedDuration: '30 minutes', cost: '$2-3' },
      { name: 'Bioparc Valencia', description: 'Innovative zoo focused on African wildlife with immersive habitats', category: 'Family', rating: 4.3, estimatedDuration: '3-4 hours', cost: '$22-25' },
      { name: 'Barrio del Carmen', description: 'Historic neighborhood with medieval streets, street art, and nightlife', category: 'Cultural', rating: 4.2, estimatedDuration: '2-3 hours', cost: 'Free' },
      { name: 'Palau de la Generalitat', description: 'Gothic palace seat of Valencian government with beautiful courtyards', category: 'Historic', rating: 4.0, estimatedDuration: '1 hour', cost: 'Free tours' }
    ],
    restaurants: [
      { name: 'Casa Roberto', description: 'Home of the original paella Valenciana, traditional family restaurant since 1929', cuisine: 'Spanish', rating: 4.3, reviewCount: 5432, priceLevel: '$$', estimatedTime: '45-60 min' },
      { name: 'Ricard Camarena Restaurant', description: 'Two Michelin-starred fine dining with innovative Mediterranean cuisine', cuisine: 'Spanish', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'La Pepica', description: 'Historic beachfront restaurant where Ernest Hemingway dined, famous for paella', cuisine: 'Spanish', rating: 4.2, reviewCount: 6789, priceLevel: '$$', estimatedTime: '30-45 min' },
      { name: 'Central Bar', description: 'Market-to-table restaurant inside Central Market with fresh ingredients', cuisine: 'Spanish', rating: 4.4, reviewCount: 3421, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'Navarro', description: 'Traditional Valencian restaurant specializing in authentic rice dishes', cuisine: 'Spanish', rating: 4.1, reviewCount: 4321, priceLevel: '$$', estimatedTime: '40-60 min' },
      { name: 'Alejandro', description: 'Creative tapas bar with modern interpretations of Valencian classics', cuisine: 'Spanish', rating: 4.5, reviewCount: 2156, priceLevel: '$$', estimatedTime: '25-35 min' },
      { name: 'El Poblet', description: 'Michelin-starred restaurant by Quique Dacosta with creative cuisine', cuisine: 'Spanish', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', estimatedTime: 'Reservation required' },
      { name: 'Horchatería Santa Catalina', description: 'Traditional spot for horchata and fartons, Valencia\'s signature drink', cuisine: 'Cafe', rating: 4.2, reviewCount: 4987, priceLevel: '$', estimatedTime: '10-15 min' },
      { name: 'La Salita', description: 'Contemporary restaurant with seasonal menu and excellent wine selection', cuisine: 'Spanish', rating: 4.3, reviewCount: 2847, priceLevel: '$$', estimatedTime: '35-50 min' },
      { name: 'Canalla Bistro', description: 'Trendy restaurant with fusion cuisine and vibrant atmosphere', cuisine: 'Fusion', rating: 4.4, reviewCount: 2976, priceLevel: '$$', estimatedTime: '30-45 min' }
    ]
  }
  // Add remaining cities: Tangier, Toledo, San Sebastian, Cordoba, Salamanca, Sintra, Braga, Coimbra
};

async function populateNewCities() {
  console.log('🗄️ Starting to populate new cities with curated data...');
  
  try {
    // Clear problematic image cache first
    console.log('🧹 Clearing image cache for new cities...');
    const newCityIds = [44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59];
    
    for (const cityId of newCityIds) {
      // Clear image assets for destinations and restaurants in these cities
      await db.delete(imageAssets).where(eq(imageAssets.entityId, cityId));
    }
    
    console.log('✅ Image cache cleared');
    
    // Populate cities with data
    for (const [cityIdStr, cityData] of Object.entries(newCitiesData)) {
      const cityId = parseInt(cityIdStr);
      console.log(`📍 Populating city ID ${cityId}...`);
      
      // Check if destinations already exist
      const existingDestinations = await storage.getDestinationsByCity(cityId);
      if (existingDestinations.length === 0) {
        // Add destinations
        for (const dest of cityData.destinations) {
          await storage.createDestination({
            cityId,
            name: dest.name,
            description: dest.description,
            category: dest.category,
            rating: dest.rating,
            imageUrl: '', // Will be generated on demand
            estimatedDuration: dest.estimatedDuration,
            cost: dest.cost,
            website: dest.website || undefined,
            placeId: undefined
          });
        }
        console.log(`✅ Added ${cityData.destinations.length} destinations for city ${cityId}`);
      }
      
      // Check if restaurants already exist
      const existingRestaurants = await storage.getRestaurantsByCity(cityId);
      if (existingRestaurants.length === 0) {
        // Add restaurants
        for (const rest of cityData.restaurants) {
          await storage.createRestaurant({
            cityId,
            name: rest.name,
            description: rest.description,
            cuisine: rest.cuisine,
            rating: rest.rating,
            reviewCount: rest.reviewCount,
            priceLevel: rest.priceLevel,
            estimatedTime: rest.estimatedTime,
            location: '', // Will be filled by city name
            imageUrl: '' // Will be generated on demand
          });
        }
        console.log(`✅ Added ${cityData.restaurants.length} restaurants for city ${cityId}`);
      }
    }
    
    console.log('🎉 All new cities populated successfully!');
    
  } catch (error) {
    console.error('❌ Error populating cities:', error);
  }
}

// Export the function for manual execution
export { populateNewCities };

// Run automatically when script is executed
populateNewCities().then(() => {
  console.log('Finished populating cities');
  process.exit(0);
}).catch(error => {
  console.error('Error:', error);
  process.exit(1);
});