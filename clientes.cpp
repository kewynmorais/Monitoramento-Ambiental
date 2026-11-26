#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

#define DHTPIN 13
#define DHTTYPE DHT11 //Em caso de sensor temp e umidade

DHT dht(DHTPIN, DHTTYPE);

const char* ssid = "Monitoramento";
const char* password = "ambiental2026";

//Tem que colocar o IP do py na rede abaixo
const char* serverUrl = "http://10.42.0.1:5000/api/dados";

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

    Serial.print("Temperatura: ");
    Serial.println(temperatura);

    Serial.print("Umidade: ");
    Serial.println(umidade);

    if (!isnan(temperatura)) {
      HTTPClient http;
      http.begin(serverUrl);
      http.addHeader("Content-Type", "application/json");

      String jsonPayload = "{\"dispositivo\":\"" + String(DISPOSITIVO_ID) + "\",\"tipo\":\"" + String(TIPO_SENSOR) + "\",\"valor\":" + String(temperatura) + "}";

      int httpResponseCode = http.POST(jsonPayload);

      Serial.print("Envio temperatura - Status HTTP: ");
      Serial.println(httpResponseCode);

      http.end();
    } else {
      Serial.println("Erro na leitura da temperatura!");
    }

    if (!isnan(umidade)) {
      HTTPClient http;
      http.begin(serverUrl);
      http.addHeader("Content-Type", "application/json");

      String jsonPayload = "{\"dispositivo\":\"" + String(DISPOSITIVO_ID) + "\",\"tipo\":\"umidade\",\"valor\":" + String(umidade) + "}";

      int httpResponseCode = http.POST(jsonPayload);

      Serial.print("Envio umidade - Status HTTP: ");
      Serial.println(httpResponseCode);

      http.end();
    } else {
      Serial.println("Erro na leitura da umidade!");
    }

  } else {
    Serial.println("Wi-Fi desconectado!");
    WiFi.reconnect();
  }

  delay(5000); // Envia a cada 5 segundos
}
