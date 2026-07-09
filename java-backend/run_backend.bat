@echo off
set JAVA_TOOL_OPTIONS=-Xmx768m
echo Starting FinsightAI SmartLedger Backend...
java -Xmx768m -jar target\finsightai-backend-0.0.1-SNAPSHOT.jar --spring.config.location=src\main\resources\application.properties
pause
