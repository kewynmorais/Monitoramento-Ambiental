#include <WiFi.h>
#include <HTTPClient.h>

#define LDR_PIN 32

const char* ssid = "Monitoramento";
const char* password = "ambiental2026";

const char* serverUrl = "http://10.42.0.1:5000/api/dados";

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
  delay(5000); 
}
