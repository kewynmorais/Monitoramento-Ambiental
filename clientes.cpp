#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT11 //Em caso de sensor temp e umidade

DHT dht(DHTPIN, DHTTYPE);

const char* ssid = "nome-da-rede";
const char* password = "senha-wifi";

//Tem que colocar o IP do py na rede abaixo
const char* serverUrl = "http://172.20.10.5:5000/api/dados";

const char* DISPOSITIVO_ID = "ESP32_01";
const char* TIPO_SENSOR = "temperatura"; //colocar o sensor aqui

void setup() {
  Serial.begin(115200);
  dht.begin();
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nESP32_01 conectado ao Wi-Fi!");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    float temperatura = dht.readTemperature();
    float umidade = dht.readHumidity();

    if (!isnan(temperatura) && !isnan(umidade)) {
      HTTPClient http;
      http.begin(serverUrl);
      http.addHeader("Content-Type", "application/json");

      String jsonPayload = "{\"dispositivo\":\"" + String(DISPOSITIVO_ID) + "\",\"tipo\":\"" + String(TIPO_SENSOR) + "\",\"valor\":" + String(temperatura) + "}";

      int httpResponseCode = http.POST(jsonPayload);
      Serial.print("Envio ESP32_01 - Status HTTP: ");
      Serial.println(httpResponseCode);

      jsonPayload = "{\"dispositivo\":\"" + String(DISPOSITIVO_ID) + "\",\"tipo\":\"umidade\",\"valor\":" + String(umidade) + "}";

      httpResponseCode = http.POST(jsonPayload);
      Serial.print("Envio ESP32_01 - Status HTTP: ");
      Serial.println(httpResponseCode);

      http.end();
    }
  }
  delay(5000); // Envia a cada 5 segundos
}