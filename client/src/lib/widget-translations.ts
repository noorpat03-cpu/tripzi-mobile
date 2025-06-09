export const widgetTranslations = {
  en: {
    // Weather Widget
    currentWeather: "Current Weather",
    temperature: "Temperature",
    feelsLike: "Feels like",
    humidity: "Humidity",
    weatherIn: "Weather in",
    
    // Destinations Widget
    topDestinations: "Top Destinations",
    exploreMore: "Explore More",
    viewDetails: "View Details",
    popularAttractions: "Popular Attractions",
    
    // Restaurants Widget
    restaurantRecommendations: "Restaurant Recommendations",
    priceRange: "Price Range",
    cuisineType: "Cuisine Type",
    openingHours: "Opening Hours",
    rating: "Rating",
    viewMenu: "View Menu",
    bookTable: "Book Table",
    
    // Currency Widget
    currencyConverter: "Currency Converter",
    from: "From",
    to: "To",
    amount: "Amount",
    convert: "Convert",
    exchangeRate: "Exchange Rate",
    
    // Translation Widget
    translateText: "Translate Text",
    enterText: "Enter text to translate",
    sourceLanguage: "Source Language",
    targetLanguage: "Target Language",
    
    // Itinerary Widget
    createItinerary: "Create Itinerary",
    myItineraries: "My Itineraries",
    addToItinerary: "Add to Itinerary",
    dayPlanner: "Day Planner",
    timeSlot: "Time Slot",
    activity: "Activity",
    duration: "Duration",
    
    // Smart Features Widget
    aiRecommendations: "AI Recommendations",
    personalizedSuggestions: "Personalized Suggestions",
    localInsights: "Local Insights",
    weatherForecast: "Weather Forecast",
    bestTimeToVisit: "Best Time to Visit",
    culturalTips: "Cultural Tips",
    safetyInformation: "Safety Information",
    
    // Common actions
    save: "Save",
    edit: "Edit",
    delete: "Delete",
    share: "Share",
    close: "Close",
    cancel: "Cancel"
  },
  
  es: {
    // Weather Widget
    currentWeather: "Clima Actual",
    temperature: "Temperatura",
    feelsLike: "Sensación térmica",
    humidity: "Humedad",
    weatherIn: "Clima en",
    
    // Destinations Widget
    topDestinations: "Destinos Principales",
    exploreMore: "Explorar Más",
    viewDetails: "Ver Detalles",
    popularAttractions: "Atracciones Populares",
    
    // Restaurants Widget
    restaurantRecommendations: "Recomendaciones de Restaurantes",
    priceRange: "Rango de Precios",
    cuisineType: "Tipo de Cocina",
    openingHours: "Horarios de Apertura",
    rating: "Calificación",
    viewMenu: "Ver Menú",
    bookTable: "Reservar Mesa",
    
    // Currency Widget
    currencyConverter: "Convertidor de Moneda",
    from: "De",
    to: "A",
    amount: "Cantidad",
    convert: "Convertir",
    exchangeRate: "Tipo de Cambio",
    
    // Translation Widget
    translateText: "Traducir Texto",
    enterText: "Ingrese texto para traducir",
    sourceLanguage: "Idioma de Origen",
    targetLanguage: "Idioma Destino",
    
    // Itinerary Widget
    createItinerary: "Crear Itinerario",
    myItineraries: "Mis Itinerarios",
    addToItinerary: "Agregar al Itinerario",
    dayPlanner: "Planificador Diario",
    timeSlot: "Franja Horaria",
    activity: "Actividad",
    duration: "Duración",
    
    // Smart Features Widget
    aiRecommendations: "Recomendaciones IA",
    personalizedSuggestions: "Sugerencias Personalizadas",
    localInsights: "Conocimientos Locales",
    weatherForecast: "Pronóstico del Tiempo",
    bestTimeToVisit: "Mejor Época para Visitar",
    culturalTips: "Consejos Culturales",
    safetyInformation: "Información de Seguridad",
    
    // Common actions
    save: "Guardar",
    edit: "Editar",
    delete: "Eliminar",
    share: "Compartir",
    close: "Cerrar",
    cancel: "Cancelar"
  },
  
  fr: {
    // Weather Widget
    currentWeather: "Météo Actuelle",
    temperature: "Température",
    feelsLike: "Ressenti",
    humidity: "Humidité",
    weatherIn: "Météo à",
    
    // Destinations Widget
    topDestinations: "Destinations Principales",
    exploreMore: "Explorer Plus",
    viewDetails: "Voir Détails",
    popularAttractions: "Attractions Populaires",
    
    // Restaurants Widget
    restaurantRecommendations: "Recommandations de Restaurants",
    priceRange: "Gamme de Prix",
    cuisineType: "Type de Cuisine",
    openingHours: "Heures d'Ouverture",
    rating: "Note",
    viewMenu: "Voir Menu",
    bookTable: "Réserver Table",
    
    // Currency Widget
    currencyConverter: "Convertisseur de Devise",
    from: "De",
    to: "À",
    amount: "Montant",
    convert: "Convertir",
    exchangeRate: "Taux de Change",
    
    // Translation Widget
    translateText: "Traduire le Texte",
    enterText: "Entrez le texte à traduire",
    sourceLanguage: "Langue Source",
    targetLanguage: "Langue Cible",
    
    // Itinerary Widget
    createItinerary: "Créer Itinéraire",
    myItineraries: "Mes Itinéraires",
    addToItinerary: "Ajouter à l'Itinéraire",
    dayPlanner: "Planificateur Quotidien",
    timeSlot: "Créneau Horaire",
    activity: "Activité",
    duration: "Durée",
    
    // Smart Features Widget
    aiRecommendations: "Recommandations IA",
    personalizedSuggestions: "Suggestions Personnalisées",
    localInsights: "Aperçus Locaux",
    weatherForecast: "Prévisions Météo",
    bestTimeToVisit: "Meilleur Moment pour Visiter",
    culturalTips: "Conseils Culturels",
    safetyInformation: "Informations de Sécurité",
    
    // Common actions
    save: "Sauvegarder",
    edit: "Modifier",
    delete: "Supprimer",
    share: "Partager",
    close: "Fermer",
    cancel: "Annuler"
  }
};

export type WidgetTranslationKey = keyof typeof widgetTranslations.en;

export function getWidgetTranslation(key: WidgetTranslationKey, lang: string = 'en'): string {
  const translations = widgetTranslations[lang as keyof typeof widgetTranslations] || widgetTranslations.en;
  return translations[key] || widgetTranslations.en[key] || key;
}