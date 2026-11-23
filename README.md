# 🔌 Circuit Simulator 3D

Simulador de circuitos interactivo usando **Three.js**, **TypeScript** y **Vite**.

## 🚀 Stack Tecnológico

- **Vite** - Build tool rápido y moderno
- **Three.js** - Librería 3D WebGL
- **TypeScript** - Type safety y mejor DX

## 📋 Características Actuales (MVP)

### ✅ Implementado
- Mesa 3D realista (MDF gris)
- Protoboard pequeña realista (170 puntos, 17x10 huecos)
  - Base de plástico beige
  - Pistas de cobre
  - Huecos cilíndricos optimizados con instancing
- Iluminación realista con sombras
  - Luz ambiental
  - Luz direccional (sol)
  - Luz puntual de trabajo
- Cámara interactiva con perspectiva de trabajo
  - Órbita con mouse drag
  - Zoom con scroll
  - Pan con teclas WASD
  - Reset con tecla R
- UI flotante en la escena
- Monitoreo de FPS

### 🔄 En Progreso
- Task 7: Optimización y profiling de performance
- Task 8: UI Overlay mejorada
- Task 9: Pulir detalles visuales
- Task 10: Documentación de arquitectura

## 📁 Estructura del Proyecto

```
src/
├── main.ts                 # Punto de entrada principal
├── systems/
│   ├── SceneManager.ts     # Gestiona escena, renderizado y loop
│   ├── MeshFactory.ts      # Factory para crear geometrías
│   ├── LightingSystem.ts   # Iluminación y sombras
│   ├── CameraController.ts # Interacción de cámara
│   └── index.ts            # Exportar sistemas
├── types/
│   └── index.ts            # Tipos compartidos
└── components/             # Componentes reutilizables (future)
```

## 🎮 Controles

| Acción | Control |
|--------|---------|
| Rotar vista | Arrastra con mouse |
| Zoom | Scroll del mouse |
| Pan | Teclas WASD |
| Reset cámara | Tecla R |

## 🛠️ Desarrollo

Requiere Node.js 20.19+ de la rama 20, o Node.js 22.12 o posterior, además de un navegador con WebGL 2.

### Instalación
```bash
npm ci
```

### Desarrollo local
```bash
npm run dev
```
Se abrirá automáticamente en `http://localhost:5173`

### Build para producción
```bash
npm run build
```

### Preview de build
```bash
npm run preview
```

## 📊 Arquitectura

### Patrón de Diseño: Module Pattern + Factory

**SceneManager**: Núcleo central que gestiona:
- Three.js Scene, Camera, Renderer
- Loop de animación (requestAnimationFrame)
- Redimensionamiento de ventana
- Callbacks de actualización

**MeshFactory**: Genera todas las geometrías:
- Materiales reutilizables
- Mesa 3D
- Protoboard con geometría optimizada (instancing)

**LightingSystem**: Gestiona iluminación:
- Luz ambiental, direccional, puntual
- Shadow mapping configurado
- Control de intensidad

**CameraController**: Interacción intuitiva:
- Órbita en coordenadas esféricas
- Zoom con limites
- Pan suave
- Perspectiva de trabajo fija

## 🎯 Próximas Fases

### Phase 2: Componentes Electrónicos
- Modelos 3D de resistencias, LEDs, cables
- Sistema de snap-to-grid
- Colocación interactiva de componentes

### Phase 3: Lógica de Circuitos
- Validación de continuidad
- Detección de cortocircuitos
- Cálculo básico de voltaje/corriente

### Phase 4: UI/UX Avanzada
- Panel de propiedades
- Inspector de circuitos
- Guardado/carga de circuitos

### Phase 5: Optimización & Publish
- Performance profiling
- Mobile responsiveness
- Despliegue en producción

## 📈 Performance

**Target**: 60 FPS en dispositivos desktop modernos

Optimizaciones actuales:
- InstancedBufferGeometry para huecos (170x menos draw calls)
- Frustum culling habilitado
- Pixel ratio limitado a 2x
- Shadow map resolution optimizada (2048x2048)

## 🐛 Debugging

Acceso global:
```javascript
window.app // Instancia de CircuitSimulator
```

## 📄 Licencia

[MIT](LICENSE)

## 👨‍💻 Autor

Desarrollado con ❤️ usando Three.js y TypeScript
