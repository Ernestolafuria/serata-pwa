const RECENT_CATEGORY = "Usati di recente";
const MY_DRINKS_CATEGORY = "I miei drink";

function drinkLabel(name, detail) {
  return detail ? `${name} (${detail})` : name;
}

const DrinkCatalog = {
  all: [
    // Cocktail
    { name: "Aperol Spritz", category: "Aperitivo", detail: null, volumeMl: 200.0, abvPercent: 9.5 },
    { name: "Campari Spritz", category: "Aperitivo", detail: null, volumeMl: 200.0, abvPercent: 12.0 },
    { name: "Hugo Spritz", category: "Aperitivo", detail: null, volumeMl: 200.0, abvPercent: 8.0 },
    { name: "Americano", category: "Aperitivo", detail: null, volumeMl: 140.0, abvPercent: 12.5 },
    { name: "Negroni", category: "Pre-Dinner", detail: null, volumeMl: 110.0, abvPercent: 24.0 },
    { name: "Negroni Sbagliato", category: "Aperitivo", detail: null, volumeMl: 150.0, abvPercent: 14.5 },
    { name: "Boulevardier", category: "Pre-Dinner", detail: null, volumeMl: 110.0, abvPercent: 26.0 },
    { name: "Old Fashioned", category: "After-Dinner", detail: null, volumeMl: 90.0, abvPercent: 32.0 },
    { name: "Manhattan", category: "Pre-Dinner", detail: null, volumeMl: 95.0, abvPercent: 30.0 },
    { name: "Dry Martini", category: "Pre-Dinner", detail: null, volumeMl: 90.0, abvPercent: 33.0 },
    { name: "Espresso Martini", category: "After-Dinner", detail: null, volumeMl: 100.0, abvPercent: 20.0 },
    { name: "Moscow Mule", category: "Long Drink", detail: null, volumeMl: 180.0, abvPercent: 11.0 },
    { name: "Gin Tonic", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Gin Lemon", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Vodka Tonic / Lemon", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Cuba Libre", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Mojito", category: "Long Drink", detail: null, volumeMl: 220.0, abvPercent: 10.5 },
    { name: "Caipirinha", category: "Pestato", detail: null, volumeMl: 160.0, abvPercent: 18.0 },
    { name: "Caipiroska", category: "Pestato", detail: null, volumeMl: 160.0, abvPercent: 17.5 },
    { name: "Margarita", category: "Sour", detail: null, volumeMl: 110.0, abvPercent: 22.0 },
    { name: "Daiquiri", category: "Sour", detail: null, volumeMl: 110.0, abvPercent: 21.0 },
    { name: "Whiskey Sour", category: "Sour", detail: null, volumeMl: 120.0, abvPercent: 18.0 },
    { name: "Cosmopolitan", category: "All Day", detail: null, volumeMl: 110.0, abvPercent: 20.0 },
    { name: "Sex on the Beach", category: "Long Drink", detail: null, volumeMl: 220.0, abvPercent: 10.0 },
    { name: "Tequila Sunrise", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 11.0 },
    { name: "Piña Colada", category: "Tropical", detail: null, volumeMl: 220.0, abvPercent: 11.5 },
    { name: "Long Island Iced Tea", category: "Long Drink", detail: null, volumeMl: 230.0, abvPercent: 22.0 },
    { name: "Bloody Mary", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 9.0 },
    { name: "Bellini / Rossini", category: "Sparkling", detail: null, volumeMl: 150.0, abvPercent: 8.0 },
    { name: "Mimosa", category: "Sparkling", detail: null, volumeMl: 150.0, abvPercent: 6.0 },
    { name: "Paloma", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.5 },
    { name: "Dark 'n' Stormy", category: "Long Drink", detail: null, volumeMl: 180.0, abvPercent: 12.0 },
    { name: "Mai Tai", category: "Tiki", detail: null, volumeMl: 160.0, abvPercent: 21.0 },
    { name: "White Russian", category: "After-Dinner", detail: null, volumeMl: 120.0, abvPercent: 21.0 },
    { name: "Black Russian", category: "After-Dinner", detail: null, volumeMl: 90.0, abvPercent: 28.0 },
    { name: "B-52", category: "Shot", detail: null, volumeMl: 45.0, abvPercent: 26.5 },

    // Birra, vino, amari e distillati
    { name: "Birra Chiara / Lager", category: "Birra", detail: "Piccola", volumeMl: 200.0, abvPercent: 5.0 },
    { name: "Birra Chiara / Lager", category: "Birra", detail: "Bottiglia / Media", volumeMl: 330.0, abvPercent: 5.0 },
    { name: "Birra Chiara / Lager", category: "Birra", detail: "Media / Pinta", volumeMl: 400.0, abvPercent: 5.0 },
    { name: "Birra Chiara / Lager", category: "Birra", detail: "Pinta UK", volumeMl: 500.0, abvPercent: 5.0 },
    { name: "Birra Doppio Malto / IPA", category: "Birra", detail: "Media", volumeMl: 330.0, abvPercent: 7.0 },
    { name: "Birra Forte / Belgian Strong", category: "Birra", detail: "Calice", volumeMl: 330.0, abvPercent: 8.5 },
    { name: "Vino Bianco / Rosato", category: "Vino", detail: "Calice", volumeMl: 125.0, abvPercent: 12.0 },
    { name: "Vino Rosso", category: "Vino", detail: "Calice", volumeMl: 125.0, abvPercent: 13.5 },
    { name: "Vino Rosso strutturato", category: "Vino", detail: "Calice abbondante", volumeMl: 150.0, abvPercent: 14.5 },
    { name: "Prosecco / Spumante Brut", category: "Spumante", detail: "Flûte", volumeMl: 125.0, abvPercent: 11.5 },
    { name: "Amaro (es. Montenegro, Jäger)", category: "Amari e liquori", detail: "Bicchierino", volumeMl: 40.0, abvPercent: 30.0 },
    { name: "Amaro alle erbe (es. Fernet)", category: "Amari e liquori", detail: "Bicchierino", volumeMl: 40.0, abvPercent: 39.0 },
    { name: "Limoncello / Liquore dolce", category: "Amari e liquori", detail: "Bicchierino", volumeMl: 40.0, abvPercent: 28.0 },
    { name: "Sambuca", category: "Amari e liquori", detail: "Bicchierino", volumeMl: 40.0, abvPercent: 40.0 },
    { name: "Grappa", category: "Distillati", detail: "Bicchierino", volumeMl: 40.0, abvPercent: 42.0 },
    { name: "Gin / Vodka / Rum / Tequila", category: "Distillati", detail: "Shot / Liscio", volumeMl: 40.0, abvPercent: 40.0 },
    { name: "Whisky / Cognac", category: "Distillati", detail: "Bicchiere basso", volumeMl: 50.0, abvPercent: 40.0 },
    // Aperitivi & Pre-Dinner
    { name: "Pirlo", category: "Aperitivo", detail: null, volumeMl: 150.0, abvPercent: 11.0 },
    { name: "Cynar Spritz", category: "Aperitivo", detail: null, volumeMl: 200.0, abvPercent: 9.0 },
    { name: "Select Spritz", category: "Aperitivo", detail: null, volumeMl: 200.0, abvPercent: 9.5 },
    { name: "Saint Germain Spritz", category: "Aperitivo", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Garibaldi", category: "Aperitivo", detail: null, volumeMl: 160.0, abvPercent: 10.5 },
    { name: "Punt e Mes & Soda", category: "Aperitivo", detail: null, volumeMl: 120.0, abvPercent: 11.5 },
    { name: "Milano-Torino", category: "Pre-Dinner", detail: null, volumeMl: 110.0, abvPercent: 20.5 },
    { name: "Vermouth Rosso liscio / ghiaccio", category: "Pre-Dinner", detail: "70 mL", volumeMl: 70.0, abvPercent: 16.0 },
    { name: "Bitter Campari liscio / ghiaccio", category: "Pre-Dinner", detail: "60 mL", volumeMl: 60.0, abvPercent: 25.0 },
    { name: "Cynar liscio / ghiaccio", category: "Pre-Dinner", detail: "60 mL", volumeMl: 60.0, abvPercent: 16.5 },

    // Long Drink & Highball
    { name: "Gin Fizz", category: "Long Drink", detail: null, volumeMl: 160.0, abvPercent: 12.5 },
    { name: "Tom Collins", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 11.0 },
    { name: "John Collins", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 11.0 },
    { name: "Vodka Lemon", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Vodka Tonic", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Rum & Cola", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Whisky & Cola", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.5 },
    { name: "Whisky Highball", category: "Long Drink", detail: null, volumeMl: 180.0, abvPercent: 11.0 },
    { name: "Tequila Tonic", category: "Long Drink", detail: null, volumeMl: 200.0, abvPercent: 10.0 },
    { name: "Aperol Soda", category: "Long Drink", detail: null, volumeMl: 150.0, abvPercent: 7.5 },
    { name: "Campari Soda", category: "Long Drink", detail: "Bottiglietta 98 mL", volumeMl: 98.0, abvPercent: 10.0 },
    { name: "Crodino / Analcolico (riferimento)", category: "Aperitivo", detail: "0,0% vol", volumeMl: 175.0, abvPercent: 0.0 },

    // Sour, Pestati, Tiki & After-Dinner
    { name: "White Lady", category: "Sour", detail: null, volumeMl: 100.0, abvPercent: 25.0 },
    { name: "Sidecar", category: "Sour", detail: null, volumeMl: 100.0, abvPercent: 24.0 },
    { name: "Amaretto Sour", category: "Sour", detail: null, volumeMl: 110.0, abvPercent: 15.0 },
    { name: "Pisco Sour", category: "Sour", detail: null, volumeMl: 110.0, abvPercent: 18.5 },
    { name: "French 75", category: "Sparkling", detail: null, volumeMl: 130.0, abvPercent: 15.0 },
    { name: "Kir / Kir Royal", category: "Sparkling", detail: null, volumeMl: 130.0, abvPercent: 11.5 },
    { name: "Zombie", category: "Tiki", detail: null, volumeMl: 220.0, abvPercent: 24.0 },
    { name: "Irish Coffee", category: "After-Dinner", detail: null, volumeMl: 180.0, abvPercent: 11.0 },
    { name: "Godfather", category: "After-Dinner", detail: null, volumeMl: 90.0, abvPercent: 32.0 },
    { name: "Rusty Nail", category: "After-Dinner", detail: null, volumeMl: 85.0, abvPercent: 33.0 },
    // Birre (formati e gradazioni reali)
    { name: "Birra Analcolica", category: "Birra", detail: "Lattina / Bottiglia 330 mL", volumeMl: 330.0, abvPercent: 0.5 },
    { name: "Birra Chiara / Lager", category: "Birra", detail: "Lattina 330 mL", volumeMl: 330.0, abvPercent: 4.8 },
    { name: "Birra Chiara / Lager", category: "Birra", detail: "Bottiglia 660 mL", volumeMl: 660.0, abvPercent: 4.8 },
    { name: "Birra Weiss / Weizen", category: "Birra", detail: "Media 400 mL", volumeMl: 400.0, abvPercent: 5.3 },
    { name: "Birra Weiss / Weizen", category: "Birra", detail: "500 mL", volumeMl: 500.0, abvPercent: 5.3 },
    { name: "Birra Blanche / Witbier", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 4.9 },
    { name: "Birra Blanche / Witbier", category: "Birra", detail: "Media 400 mL", volumeMl: 400.0, abvPercent: 4.9 },
    { name: "Birra Pilsner", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 5.0 },
    { name: "Birra Pilsner", category: "Birra", detail: "Media 400 mL", volumeMl: 400.0, abvPercent: 5.0 },
    { name: "American Pale Ale (APA)", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 5.5 },
    { name: "India Pale Ale (IPA)", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 6.5 },
    { name: "India Pale Ale (IPA)", category: "Birra", detail: "Media 400 mL", volumeMl: 400.0, abvPercent: 6.5 },
    { name: "Double IPA / Imperial IPA", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 8.2 },
    { name: "Stout / Porter", category: "Birra", detail: "Media 400 mL", volumeMl: 400.0, abvPercent: 5.2 },
    { name: "Stout / Porter", category: "Birra", detail: "Pinta UK 568 mL", volumeMl: 568.0, abvPercent: 4.5 },
    { name: "Birra d'Abbazia / Dubbel", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 6.8 },
    { name: "Birra d'Abbazia / Tripel", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 8.5 },
    { name: "Birra Bock / Doppelbock", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 7.5 },
    { name: "Radler / Birra e Lemon", category: "Birra", detail: "330 mL", volumeMl: 330.0, abvPercent: 2.0 },

    // Vini e Spumanti (calici e flûte reali)
    { name: "Vino Bianco fermo", category: "Vino", detail: "Calice 125 mL", volumeMl: 125.0, abvPercent: 12.0 },
    { name: "Vino Bianco fermo", category: "Vino", detail: "Calice abbondante 150 mL", volumeMl: 150.0, abvPercent: 12.5 },
    { name: "Vino Bianco strutturato / Aromatico", category: "Vino", detail: "Calice 150 mL", volumeMl: 150.0, abvPercent: 13.5 },
    { name: "Vino Rosato", category: "Vino", detail: "Calice 125 mL", volumeMl: 125.0, abvPercent: 12.0 },
    { name: "Vino Rosso giovane / leggero", category: "Vino", detail: "Calice 150 mL", volumeMl: 150.0, abvPercent: 12.5 },
    { name: "Vino Rosso medio", category: "Vino", detail: "Calice 150 mL", volumeMl: 150.0, abvPercent: 13.5 },
    { name: "Vino Rosso importante / Riserva", category: "Vino", detail: "Calice 150 mL", volumeMl: 150.0, abvPercent: 14.5 },
    { name: "Vino liquoroso / Marsala / Porto", category: "Vino", detail: "Calice 75 mL", volumeMl: 75.0, abvPercent: 19.0 },
    { name: "Vino dolce / Passito", category: "Vino", detail: "Calice 75 mL", volumeMl: 75.0, abvPercent: 14.0 },
    { name: "Prosecco / Spumante Extra Dry", category: "Spumante", detail: "Flûte 125 mL", volumeMl: 125.0, abvPercent: 11.0 },
    { name: "Franciacorta / Metodo Classico Brut", category: "Spumante", detail: "Flûte / Calice 125 mL", volumeMl: 125.0, abvPercent: 12.5 },
    { name: "Champagne Brut", category: "Spumante", detail: "Flûte / Calice 125 mL", volumeMl: 125.0, abvPercent: 12.5 },
    { name: "Spumante Dolce / Moscato d'Asti", category: "Spumante", detail: "Calice 125 mL", volumeMl: 125.0, abvPercent: 5.5 },

    // Amari, Liquori e Distillati (dosaggi reali da banco)
    { name: "Amaro italiano (es. Montenegro, Lucano)", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 28.0 },
    { name: "Amaro erboristico / forte (es. Fernet, Unicum)", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 39.0 },
    { name: "Amaro alle erbe di montagna (es. Braulio, Genepy)", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 24.0 },
    { name: "Limoncello", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 30.0 },
    { name: "Mirto", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 30.0 },
    { name: "Sambuca", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 40.0 },
    { name: "Liquore al caffè / crema / nocino", category: "Amari e liquori", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 25.0 },
    { name: "Grappa giovane / morbida", category: "Distillati", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 40.0 },
    { name: "Grappa barricata / invecchiata", category: "Distillati", detail: "Bicchierino 40 mL", volumeMl: 40.0, abvPercent: 42.0 },
    { name: "Gin", category: "Distillati", detail: "Shot / Liscio 40 mL", volumeMl: 40.0, abvPercent: 40.0 },
    { name: "Vodka secca", category: "Distillati", detail: "Shot / Liscio 40 mL", volumeMl: 40.0, abvPercent: 40.0 },
    { name: "Rum bianco / chiaro", category: "Distillati", detail: "Shot / Liscio 40 mL", volumeMl: 40.0, abvPercent: 37.5 },
    { name: "Rum scuro / invecchiato", category: "Distillati", detail: "Bicchiere basso 50 mL", volumeMl: 50.0, abvPercent: 40.0 },
    { name: "Tequila Blanco / Reposado", category: "Distillati", detail: "Shot 40 mL", volumeMl: 40.0, abvPercent: 38.0 },
    { name: "Mezcal", category: "Distillati", detail: "Shot 40 mL", volumeMl: 40.0, abvPercent: 42.0 },
    { name: "Scotch Whisky / Bourbon", category: "Distillati", detail: "Bicchiere basso 50 mL", volumeMl: 50.0, abvPercent: 40.0 },
    { name: "Whisky Single Malt / Cask", category: "Distillati", detail: "Bicchiere basso 50 mL", volumeMl: 50.0, abvPercent: 46.0 },
    { name: "Cognac / Brandy / Armagnac", category: "Distillati", detail: "Bicchiere basso 50 mL", volumeMl: 50.0, abvPercent: 40.0 }
  ],

  fold(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  },

  filter(list, query) {
    const words = this.fold(query).trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return list;
    return list.filter((d) => {
      const hay = this.fold(`${d.name} ${d.detail || ""} ${d.category}`);
      return words.every((w) => hay.includes(w));
    });
  },

  search(query) {
    return this.filter(this.all, query);
  }
};