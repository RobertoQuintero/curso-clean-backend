# Repositorios (implementaciones)

Implementaciones del contrato ProductRepository, una en memoria y otra con SQLite.

La de SQLite conserva los productos entre reinicios; la de memoria permite ejecutar los tests sin base de datos. Tener ambas permite cambiar de tecnología sin tocar los casos de uso.
