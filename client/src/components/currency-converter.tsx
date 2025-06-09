import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowUpDown, DollarSign, TrendingUp } from "lucide-react";
import { useWidgetTranslation } from "@/hooks/use-widget-translation";
import type { City } from "@shared/schema";

const CURRENCIES = [
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥" },
  { code: "INR", name: "Indian Rupee", symbol: "₹" },
  { code: "KRW", name: "South Korean Won", symbol: "₩" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$" },
  { code: "MXN", name: "Mexican Peso", symbol: "$" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
  { code: "THB", name: "Thai Baht", symbol: "฿" },
  { code: "AED", name: "UAE Dirham", symbol: "د.إ" },
  { code: "SAR", name: "Saudi Riyal", symbol: "﷼" },
  { code: "EGP", name: "Egyptian Pound", symbol: "£" },
];

interface CurrencyConverterProps {
  selectedCity?: City;
}

export default function CurrencyConverter({ selectedCity }: CurrencyConverterProps) {
  const [amount, setAmount] = useState("1");
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("EUR");
  const { tw } = useWidgetTranslation();

  // Update target currency when city changes
  useEffect(() => {
    if (selectedCity?.currency) {
      setToCurrency(selectedCity.currency);
    }
  }, [selectedCity]);

  const { data: conversionData, isLoading } = useQuery({
    queryKey: ["/api/currency/convert", fromCurrency, toCurrency, amount],
    queryFn: async () => {
      const params = new URLSearchParams({
        from: fromCurrency,
        to: toCurrency,
        amount: amount
      });
      const response = await fetch(`/api/currency/convert?${params}`);
      if (!response.ok) {
        throw new Error('Currency conversion failed');
      }
      return response.json();
    },
    enabled: !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 && fromCurrency !== toCurrency,
    staleTime: 1 * 60 * 1000, // Cache for 1 minute
  });

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  const formatCurrency = (value: number, currencyCode: string) => {
    const currency = CURRENCIES.find(c => c.code === currencyCode);
    return `${currency?.symbol || currencyCode} ${value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };

  return (
    <section className="py-8 sm:py-12 bg-netflix-gray">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold mb-2 sm:mb-4">
            {tw('currencyConverter')}
            {selectedCity && (
              <span className="text-lg text-gray-400 block mt-2">
                Converting to {selectedCity.name} currency ({selectedCity.currency})
              </span>
            )}
          </h2>
          <p className="text-text-secondary text-sm sm:text-base max-w-2xl mx-auto">
            Get real-time exchange rates for accurate currency conversion
          </p>
        </div>

        <Card className="max-w-2xl mx-auto bg-gradient-to-br from-blue-900 to-purple-900 border-blue-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <DollarSign className="h-5 w-5 text-blue-400" />
              Exchange Rate Calculator
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Amount Input */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Amount
              </label>
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="0"
                step="0.01"
                className="bg-blue-800/50 border-blue-600 text-white text-lg text-center focus:border-purple-500 focus:ring-purple-500"
                placeholder="Enter amount"
              />
            </div>

            {/* Currency Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  From
                </label>
                <Select value={fromCurrency} onValueChange={setFromCurrency}>
                  <SelectTrigger className="bg-blue-800/50 border-blue-600 text-white focus:border-purple-500 focus:ring-purple-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-blue-900 border-blue-700">
                    {CURRENCIES.map((currency) => (
                      <SelectItem
                        key={currency.code}
                        value={currency.code}
                        className="text-white hover:bg-blue-800 focus:bg-purple-800"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm">{currency.code}</span>
                          <span className="text-blue-300">{currency.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-center sm:justify-start">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={swapCurrencies}
                  className="text-blue-400 hover:text-white hover:bg-purple-700 p-2 border border-blue-600 hover:border-purple-500"
                >
                  <ArrowUpDown className="h-4 w-4" />
                </Button>
              </div>

              <div className="sm:order-last">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  To
                </label>
                <Select value={toCurrency} onValueChange={setToCurrency}>
                  <SelectTrigger className="bg-blue-800/50 border-blue-600 text-white focus:border-purple-500 focus:ring-purple-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-blue-900 border-blue-700">
                    {CURRENCIES.map((currency) => (
                      <SelectItem
                        key={currency.code}
                        value={currency.code}
                        className="text-white hover:bg-blue-800 focus:bg-purple-800"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm">{currency.code}</span>
                          <span className="text-blue-300">{currency.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Conversion Result */}
            <div className="bg-gradient-to-r from-blue-800/70 to-purple-800/70 rounded-lg p-4 text-center border border-blue-600">
              {isLoading ? (
                <div className="flex items-center justify-center space-x-2 text-blue-300">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-400"></div>
                  <span>Converting...</span>
                </div>
              ) : conversionData ? (
                <div className="space-y-2">
                  <div className="text-lg">
                    <span className="text-gray-300">
                      {formatCurrency(parseFloat(amount) || 1, fromCurrency)}
                    </span>
                    <span className="text-gray-400 mx-2">=</span>
                    <span className="text-green-400 font-semibold">
                      {formatCurrency(conversionData.convertedAmount, toCurrency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-sm text-gray-400">
                    <TrendingUp className="h-4 w-4" />
                    <span>
                      1 {fromCurrency} = {conversionData.rate.toFixed(4)} {toCurrency}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    Last updated: {new Date(conversionData.updatedAt).toLocaleTimeString()}
                  </div>
                </div>
              ) : (
                <div className="text-gray-400">
                  Enter an amount to see conversion
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}