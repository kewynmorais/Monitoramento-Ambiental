#include <WiFi.h>
#include <HTTPClient.h>

#define LDR_PIN 34 // Pino Analógico

const char* ssid = "nome-da-rede";
const char* password = "senha-wifi";

//Tem que colocar o IP do py na rede abaixo
const char* serverUrl = "http://172.20.10.5:5000/api/dados";

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nESP32_02 conectado ao Wi-Fi!");
}

void loop() {
    if (WiFi.status() == WL_CONNECTED) {
        int valorLuz = analogRead(LDR_PIN);

    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");

    String jsonPayload = "{\"dispositivo\":\"ESP32_02\",\"tipo\":\"luminosidade\",\"valor\":" + String(valorLuz) + "}";

    int httpResponseCode = http.POST(jsonPayload);
    Serial.print("Envio ESP32_02 - Status HTTP: ");
    Serial.println(httpResponseCode);
    http.end();
  }
  delay(5000); // Envia a cada 5 segundos
}