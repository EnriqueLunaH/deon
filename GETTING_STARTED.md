# 🚀 Getting Started - Circuit Simulator 3D

## 📦 Proyecto Completado: 60% ✅

Has recibido un **simulador de circuitos 3D funcional** con mesa y protoboard realistas.

---

## ⚡ Quick Start

### 1. Instalar Dependencias
```bash
npm ci
```

### 2. Correr en Desarrollo
```bash
npm run dev
```
Se abrirá automáticamente en: **http://localhost:5173**

### 3. Ver el Resultado
- **Mesa 3D gris** con iluminación realista
- **Protoboard pequeña** (170 puntos) con huecos detallados
- **Controles intuitivos** de cámara
- **UI flotante** con instrucciones

---

## 🎮 Controles

| Control | Acción |
|---------|--------|
| **Arrastra** con mouse | Rotar vista alrededor de la mesa |
| **Scroll** del mouse | Zoom in/out |
| **W/A/S/D** | Pan suave (mover vista) |
| **R** | Reset - volver a posición inicial |

---

## 📁 Estructura del Proyecto

```
src/
├── main.ts                   # Punto de entrada
├── systems/                  # Core systems
│   ├── SceneManager.ts      # Gestión de escena
│   ├── MeshFactory.ts       # Creación de geometrías
│   ├── LightingSystem.ts    # Iluminación y sombras
│   ├── CameraController.ts  # Control de cámara
│   └── index.ts
├── types/                    # TypeScript types
│   └── index.ts
└── components/              # Para futuros componentes
```

---

## 🎯 Qué Está Implementado

### ✅ Escena 3D
- Mesa realista (MDF gris)
- Protoboard pequeña (17x10 huecos)
- Iluminación con sombras realistas

### ✅ Interacción
- Órbita fluida alrededor de la mesa
- Zoom suave
- Pan con teclado
- Reset de cámara

### ✅ Performance
- Objetivo de 60 FPS en equipos de escritorio modernos
- Geometrías optimizadas (instancing)
- Sombras en tiempo real

### ✅ Desarrollo
- TypeScript con tipos completos
- Vite para desarrollo rápido
- Build optimizado para producción

---

## 🛠️ Build para Producción

```bash
npm run build
```

Se generará la carpeta `dist/` lista para publicar en cualquier host estático.

```bash
npm run preview
```

Para vista previa del build generado.

---

## 🔄 Próximos Pasos

### Phase 1 (En Progreso - 60%)
- ✅ Escena 3D funcional
- ✅ Iluminación y sombras
- ✅ Controles de cámara
- ⏳ Task 7: Optimización (profiling)
- ⏳ Task 8: UI mejorada
- ⏳ Task 9: Detalles visuales
- ⏳ Task 10: Documentación

### Phase 2 (Siguiente)
- Componentes electrónicos 3D
- Snap-to-grid
- Colocación interactiva

### Phase 3
- Lógica de circuitos
- Validación de continuidad
- Cálculos V/I/P

### Phase 4
- UI avanzada
- Guardado/carga
- Editor visual

---

## 🧪 Testing & Debugging

### Ver Console
Abre DevTools (F12) → Console para ver logs de inicialización.

### Acceso Global
```javascript
// En la consola del navegador:
window.app  // Instancia de CircuitSimulator
```

### Performance Profiling
1. Abre DevTools (F12)
2. Ir a "Performance" tab
3. Grabar mientras rotas la cámara
4. Verificar que frame time está bajo 16.6ms

---

## 🎨 Personalizando

### Cambiar Colores
Edita `src/systems/MeshFactory.ts`:
```typescript
// Mesa (línea ~44)
color: 0x888888  // Cambiar este valor

// Protoboard (línea ~54)
color: 0xf5f5dc  // Cambiar este valor
```

### Cambiar Iluminación
Edita `src/systems/LightingSystem.ts`:
```typescript
// Intensidad (línea ~12)
this.ambientLight.intensity = 0.6  // Cambiar aquí
```

### Cambiar Tamaño de Protoboard
Edita `src/main.ts`:
```typescript
const protoboard = this.meshFactory.createProtobread({
  rows: 10,      // Cambiar aquí
  columns: 17,   // O aquí
  position: { x: 0, y: -0.35, z: 0 }
});
```

---

## 📊 Arquitectura de Código

**Patrón:** Factory + Module Pattern

```
CircuitSimulator (main.ts)
    ↓
SceneManager (núcleo)
    ├─ Scene 3D
    ├─ Camera
    ├─ Renderer
    └─ Animation Loop
        ↓
    MeshFactory (geometrías)
    LightingSystem (iluminación)
    CameraController (interacción)
```

**Ventajas:**
- Separación de responsabilidades clara
- Fácil de testear
- Fácil de extender
- TypeScript con tipos completos

---

## 🐛 Troubleshooting

### "Port 5173 is already in use"
```bash
# Usar puerto diferente
npm run dev -- --port 3000
```

### Canvas no aparece
1. Verifica que `index.html` tiene `<canvas id="canvas"></canvas>`
2. Abre la consola (F12) para ver errores
3. Revisa que `src/main.ts` está siendo cargado

### Baja performance (< 60 FPS)
1. Abre DevTools → Performance
2. Verifica que frame time < 16.6ms
3. Revisa el GPU en DevTools → Rendering
4. Considerá reducir resolución de sombras en `LightingSystem.ts`

### No puedo rotar la cámara
1. Verifica que el canvas tiene foco (haz click en él)
2. Revisa la consola para errores
3. Intenta presionar "R" para resetear la cámara

---

## 📚 Recursos Útiles

- [Three.js Documentation](https://threejs.org/docs/)
- [Three.js Examples](https://threejs.org/examples/)
- [Vite Documentation](https://vitejs.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

---

## 💬 Próximas Acciones

1. **Correr el proyecto**: `npm run dev`
2. **Probar los controles**: Rota, zoom, pan
3. **Explorar el código**: Leer `src/main.ts` como punto de entrada
4. **Continuar con Phase 2**: Agregar componentes electrónicos

---

## ✨ Resumen

**Has recibido:**
- ✅ Proyecto Vite + Three.js + TypeScript completamente funcional
- ✅ Escena 3D con mesa y protoboard realistas
- ✅ Iluminación avanzada con sombras
- ✅ Controles de cámara intuitivos
- ✅ Indicador de FPS en pantalla
- ✅ Código bien estructurado y documentado

**Próximo:** Decide si continuar con Phase 1 (pulir detalles) o pasar a Phase 2 (componentes).

---

**¡Disfruta tu simulador de circuitos! 🔌** 🚀
