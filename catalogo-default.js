// Catálogo inicial de productos (solo nombres, precios y colores).
//
//   precio        = "Precio Cliente": lo que te paga la tiendita (es el que usa la app)
//   precioUsuario = "Precio Usuario": el precio de etiqueta, al que la tiendita
//                   se lo vende al consumidor final.
//   colores       = si el producto viene en varios colores, aquí van. Cada
//                   color lleva su PROPIA cuenta de piezas.
//
// Este archivo es PÚBLICO: aquí NO van costos ni proveedores. Esos viven en
// el celular y viajan por la nube cerrados con tu contraseña.
//
// Esto solo se usa la PRIMERA vez que abres la app en un celular nuevo.
// Después, tú puedes agregar / editar / borrar productos desde "Ajustes > Productos"
// y tus cambios se guardan en tu celular (no aquí).
const CATALOGO_DEFAULT = [
  // ----- Cubo robusto -----
  // Principal, primero en la Vitrina. Es el GAR063 con el diseño mejorado: se
  // vende más caro ($50) y convive en la misma nota con el de $35.
  { nombre: "Cargador Cubo Robusto", precio: 50, precioUsuario: 65 },
  { nombre: "Cable Tipo C CAB237", precio: 35, precioUsuario: 50 },
  { nombre: "Cable iPhone CAB238", precio: 35, precioUsuario: 50 },
  // Sin colores a propósito: su foto muestra los cuatro juntos y se exhibe en
  // una sola diapositiva. Va a consignación, así que no lleva cuenta de piezas.
  { nombre: "Audífono Buytiti EZ-165", precio: 35, precioUsuario: 50 },
  { nombre: "Cable V8 CAB236", precio: 50, precioUsuario: 65 },
  { nombre: "Cargador de Carga Media 2 Amp GAR063", precio: 35, precioUsuario: 50 },
  { nombre: "Reloj Inteligente T-500", precio: 210, precioUsuario: 260, colores: ["Negro", "Naranja", "Blanco", "Azul"] },
  { nombre: "Audífonos Inalámbricos TWS 1 Hora AUT205", precio: 220, precioUsuario: 270, colores: ["Negro", "Blanco"] },
  { nombre: "Audífonos Clip 1 Hora AUT210", precio: 250, precioUsuario: 300 },
  { nombre: "Power Bank con Cables 5000 mAh GAR261", precio: 190, precioUsuario: 245 },
  { nombre: "Power Bank con Cables 10,000 mAh GAR148", precio: 220, precioUsuario: 270 },
  { nombre: "Cable T.C Carga Rápida 3 Amp CAB251", precio: 50, precioUsuario: 65 },
  { nombre: "Cargador Carro Doble USB 2 Amp GAR128", precio: 50, precioUsuario: 65 },
  { nombre: "Soporte Magnético para Celular PJ097", precio: 50, precioUsuario: 65 },
  { nombre: "Cable T.C - iPhone CAB258", precio: 50, precioUsuario: 65 },
  { nombre: "Cable T.C - T.C CAB252", precio: 50, precioUsuario: 65 },
  { nombre: "Cable Plug 3.5 VGA / Audio / Video 1.5 Mts", precio: 30, precioUsuario: 45 },
  { nombre: "Cable Pulpo CAB259", precio: 80, precioUsuario: 120 },
  { nombre: "Cargador Doble T.C y USB GAR161", precio: 80, precioUsuario: 100 },
  { nombre: "Mouse Inalámbrico RAT001", precio: 105, precioUsuario: 135 },
  { nombre: "Audífonos Inalámbricos de Colores INPODS12", precio: 120, precioUsuario: 150, colores: ["Negro", "Blanco", "Gris", "Rosa", "Azul", "Azul marino", "Verde", "Amarillo"] },
  { nombre: "Cable HDMI 3 M", precio: 50, precioUsuario: 65 },
  { nombre: "Tira Led de 5 Mts", precio: 125, precioUsuario: 160 },
  { nombre: "Bocina BOC060", precio: 230, precioUsuario: 300, colores: ["Negro", "Rojo"] },
  { nombre: "Bocina BOC062", precio: 160, precioUsuario: 210, colores: ["Negro", "Rojo"] },
  { nombre: "Bocina BOC241", precio: 325, precioUsuario: 420 },
  { nombre: "Bocina BOC242", precio: 240, precioUsuario: 310, colores: ["Negro", "Rojo"] },
  { nombre: "Bocina BOC243", precio: 190, precioUsuario: 250, colores: ["Negro", "Rojo"] },
  { nombre: "Bocina BOC244", precio: 195, precioUsuario: 255, colores: ["Negro", "Rojo"] },
  { nombre: "Bocina BOC250", precio: 470, precioUsuario: 610 },
  { nombre: "Audífonos Earpods (para iPhone)", precio: 70, precioUsuario: 90 },
  { nombre: "Audífonos (para T.C.) AUT125", precio: 70, precioUsuario: 90 },
  { nombre: "Cargador Con Cable T.C. a T.C. GAR153", precio: 80, precioUsuario: 100 },
  { nombre: "Cargador Con Cable T.C. a iPhone GAR154", precio: 80, precioUsuario: 100 },
  { nombre: "Cargador Carga Rápida 20W GAR152", precio: 80, precioUsuario: 120, colores: ["Negro", "Blanco"] },
  { nombre: "Cargador Carga Rápida 30W GAR164", precio: 130, precioUsuario: 160, colores: ["Negro", "Blanco"] },
  { nombre: "Cargador T.C. 45W GAR172", precio: 150, precioUsuario: 180, colores: ["Negro", "Blanco"] },
  { nombre: "Cargador Carga Rápida 45W GAR171", precio: 210, precioUsuario: 250, colores: ["Negro", "Blanco"] },
  { nombre: "Receptor Bluetooth XO8127", precio: 65, precioUsuario: 85 },
  { nombre: "Soporte Universal Con Base Giratoria (Base Metal)", precio: 45, precioUsuario: 60 },
  { nombre: "Cargador Inalámbrico 1 Hora GAR151", precio: 180, precioUsuario: 220 },
  { nombre: "Audífonos Clip On (G-TIDE)", precio: 250, precioUsuario: 300, colores: ["Negro", "Blanco", "Verde", "Azul", "Morado"] },
  { nombre: "Bocina Inalámbrica para Bicicleta (Min. 5 pz)", precio: 170, precioUsuario: 220, colores: ["Negro", "Blanco", "Rojo", "Azul"] },
  { nombre: "Audífonos Deportivos (Min. 5 pz) AC01", precio: 210, precioUsuario: 260, colores: ["Negro", "Blanco", "Morado"] },
  { nombre: "Audífonos Chicos Colores L22 (5 pz)", precio: 160, precioUsuario: 190, colores: ["Negro", "Blanco", "Lila", "Rosa"] },
];
