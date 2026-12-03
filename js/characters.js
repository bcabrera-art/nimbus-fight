/* ==========================================================================
   NIMBUS FIGHT - CHARACTER REGISTRY & AUTOMATED CHARACTER FACTORY SCHEMA
   ========================================================================== */

const DEFAULT_CHARACTERS = [
    {
        id: 'luis_luis',
        name: 'LUIS LUIS #49',
        subtitle: 'El Cletero de la Madrugada (#49)',
        badgeNumber: '49',
        archetype: 'All-Rounder / Cletero Gravel',
        refImage: 'Referencias Personajes/nuevo_luisluis_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/luisluis/luisluis-portrait.png',
        bio: 'Leyenda de la cleta (#49) con casco 49, maillot PBP azul, chaleco reflectante neón y su fiel bicicleta gravel.',
        stats: {
            maxHp: 1000,
            speed: 5.2,
            jumpForce: 13.8,
            attackPower: 1.05,
            defense: 1.0
        },
        appearance: {
            skin: '#dfa379',
            headgear: 'helmet',      // 'helmet' | 'headband' | 'cap' | 'visor' | 'hair'
            helmetColor: '#2d323e',
            badgeText: '49',
            beard: false,
            earbuds: true,
            hairColor: '#1b1714',
            jerseyPrimary: '#0c43b8',   // Royal Blue PBP jersey
            jerseySecondary: '#f5f7fa', // White sleeve panel
            jerseyAccent: '#e6192e',    // Red collar & French stripe
            sleevesColor: '#2d323e',
            glovesColor: '#171920',
            shortsColor: '#6d4e34',     // Khaki pants
            shoesColor: '#0e1017',
            auraColor: '#00e5ff'
        },
        moves: {
            power: {
                name: '¡Bidonazo con Malicia!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 85,
                color: '#00e5ff',
                projectileStyle: 'bottle',
                description: 'Lanza su caramañola presurizada directo al cuerpo pa’ cortar el envión.'
            },
            dash: {
                name: 'La Media Volá en Ruta 68',
                command: '↓ ↙ ← + Patada (o ←/→ + O)',
                type: 'dash',
                damage: 95,
                color: '#ff2a55',
                description: 'Embiste a todo lo que da la cadencia con el chaleco reflectante prendido.'
            },
            super: {
                name: 'El Monólogo de la Cadencia',
                command: 'Tecla L (1 Barra Super)',
                damage: 190,
                color: '#ffd500',
                description: 'Descarga todo el poder de 1200 km sin haber pagado ni un peaje.'
            },
            ultra: {
                name: 'ULTRA: ¡MODO FROZONO (10s · DAÑO x1.3)!',
                command: 'Tecla M / L (3 Barras Ultra)',
                damage: 'x1.3',
                hits: '10s',
                color: '#3ff0ff',
                description: 'Se transforma en Modo Frozono durante 10 segundos: todos sus golpes y rayos de hielo pegan x1.3.'
            },
            assist: {
                name: '¡Atropello en la Cleta #49!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'bicycle',
                damage: 130,
                color: '#ff6b00',
                description: 'Su bicicleta gravel #49 cruza el escenario arrollando al rival.'
            },
            finisher: {
                name: '¡HECHO PEBRE EN PLATO GRANDE!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'bicycle_overdrive',
                description: 'Luis Luis pasa por encima con la cleta #49 y sube la victoria a Strava.'
            }
        }
    },
    {
        id: 'benja',
        name: 'BENJA',
        subtitle: 'El Clavador Sin Dientes',
        badgeNumber: '🏀',
        archetype: 'Brawler / Cancha de Basket',
        refImage: 'Referencias Personajes/benja_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/benja/benja-portrait.png',
        bio: 'Llega con chaqueta café chiporro y New Balance listo para transformar la arena en una cancha de basket, clavarse en el aro rompiéndose los dientes y empapar a todos en sangre.',
        stats: {
            maxHp: 1030,
            speed: 5.5,
            jumpForce: 14.0,
            attackPower: 1.09,
            defense: 1.0
        },
        appearance: {
            skin: '#e4a678',
            headgear: 'hair',
            helmetColor: '#2b1d14',
            badgeText: '🏀',
            beard: true,
            earbuds: false,
            hairColor: '#2b1d14',
            jerseyPrimary: '#a87642',
            jerseySecondary: '#ff6a2a',
            jerseyAccent: '#ff2e44',
            sleevesColor: '#a87642',
            glovesColor: '#e4a678',
            shortsColor: '#252830',
            shoesColor: '#e6dcc8',
            auraColor: '#ff6a2a'
        },
        moves: {
            power: {
                name: '¡Balonazo en Llamas!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 85,
                color: '#ff6a2a',
                projectileStyle: 'basketball',
                description: 'Lanza una pelota de básquetbol prendida fuego directo a la cara.'
            },
            dash: {
                name: 'Derechazo de Chiporro',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 98,
                color: '#ffd23b',
                description: 'Acorrala al rival con un combo pesado de chaqueta café.'
            },
            super: {
                name: '¡Rebote Sangriento!',
                command: 'Tecla L (1 Barra Super)',
                damage: 195,
                color: '#ff3b4e',
                description: 'Salta con la camiseta de basket en llamas machacando el área.'
            },
            ultra: {
                name: 'ULTRA: ¡CLAVADA ROMPEDIENTES EN CANCHA DE BASKET!',
                command: 'Tecla M (3 Barras Ultra)',
                damage: 340,
                hits: 1,
                color: '#ff2038',
                description: 'Cambia el escenario a una cancha de basket, hace una clavada rompiéndose los dientes con el aro y empapa a todos en sangre.'
            },
            assist: {
                name: '¡Pase Bomba Incendiario!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 125,
                color: '#ff8c2a',
                description: 'Cruza la cancha asistiendo con un balón de basket ardiente.'
            },
            finisher: {
                name: '¡BAÑO DE SANGRE EN LA TABLA!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Te estampa contra el tablero dejándote sin dientes en el parqué.'
            }
        }
    },
    {
        id: 'ignacioflores',
        name: 'IGNACIO PATRICIO FLORES JIMENEZ',
        subtitle: 'El Galán del Mullet y el Cafecito',
        badgeNumber: '☕',
        archetype: 'Shoto / Cafecito Pa La Caña',
        refImage: 'Referencias Personajes/ignacio_poses_v2_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/ignacioflores/ignacioflores-portrait.png',
        bio: 'Corte mullet impecable, bigote de respeto, buzo verde de tres tiras, tazón de café pa la caña y su letal Ultimate BATINEITOR ("¿Sale batido?").',
        stats: {
            maxHp: 1030,
            speed: 5.1,
            jumpForce: 13.7,
            attackPower: 1.08,
            defense: 1.04
        },
        appearance: {
            skin: '#dfa074',
            headgear: 'hair',
            helmetColor: '#1b1714',
            badgeText: '☕',
            beard: true,
            earbuds: false,
            hairColor: '#1b1714',
            jerseyPrimary: '#1f5c3a',
            jerseySecondary: '#ffffff',
            jerseyAccent: '#7dff9b',
            sleevesColor: '#1f5c3a',
            glovesColor: '#dfa074',
            shortsColor: '#252630',
            shoesColor: '#171922',
            auraColor: '#7dff9b'
        },
        moves: {
            power: {
                name: '¡Café Hirviendo pa’ la Caña!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 90,
                color: '#7dff9b',
                projectileStyle: 'cafe',
                description: 'Lanza un tazón de café recién hervido que quema al contacto.'
            },
            dash: {
                name: 'Cornete sin Botar el Tazón',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 95,
                color: '#ffffff',
                description: 'Se desliza con el buzo verde repartiendo combos con una mano.'
            },
            super: {
                name: '¡Shampoo pal Mullet!',
                command: 'Tecla L (1 Barra Super)',
                damage: 195,
                color: '#7dff9b',
                description: 'Uppercut eléctrico de tazón cargado que manda al rival a volar.'
            },
            ultra: {
                name: 'ULTRA: ¡BATINEITOR! (¿SALE BATIDO?)',
                command: 'Tecla L / M (3 Barras Ultra)',
                damage: 340,
                hits: 1,
                color: '#3ff0ff',
                description: 'Levanta los brazos al cielo al grito de "¿Sale batido?" invocando la esfera gigante de batido BATINEITOR cargada de rayos eléctricos.'
            },
            assist: {
                name: '¡Termo de Café con Malicia!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 130,
                color: '#1f5c3a',
                description: 'Entra tirando vapor hirviendo para abrir el combo.'
            },
            finisher: {
                name: '¡QUEMADO CON AGUA DEL HERVIDOR!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Te deja pagando con el puro bigote y ni se le enfría el tazón.'
            }
        }
    },
    {
        id: 'nekevera',
        name: 'EL NEKE VERA',
        subtitle: 'El del Bucket Hat y el Canguro',
        badgeNumber: '🦘',
        archetype: 'Striker / Apoyo Canguro Boxeador',
        refImage: 'Referencias Personajes/nekevera_sprites_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/nekevera/nekevera-portrait.png',
        bio: 'Bucket hat azul bandana, lentes rojos, polera Lolita Editores y lata en mano. Silba dos veces y entra su Canguro Boxeador a repartir cornetes.',
        stats: {
            maxHp: 1020,
            speed: 5.3,
            jumpForce: 13.7,
            attackPower: 1.07,
            defense: 1.02
        },
        appearance: {
            skin: '#dfa074',
            headgear: 'cap',
            helmetColor: '#3b78b8',
            badgeText: '🦘',
            beard: true,
            earbuds: false,
            hairColor: '#1b1714',
            jerseyPrimary: '#1f2c4d',
            jerseySecondary: '#ffffff',
            jerseyAccent: '#e8384f',
            sleevesColor: '#1f2c4d',
            glovesColor: '#dfa074',
            shortsColor: '#252630',
            shoesColor: '#171922',
            auraColor: '#3ff0ff'
        },
        moves: {
            power: {
                name: '¡Latazo de Lolita al Hocico!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 88,
                color: '#e8384f',
                projectileStyle: 'lata',
                description: 'Lanza su lata roja girando a toda velocidad.'
            },
            dash: {
                name: '¡Patada Voladora con Bucket Hat!',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 96,
                color: '#3ff0ff',
                description: 'Patada alta de verano sin que se le caigan los lentes rojos.'
            },
            super: {
                name: '¡Combo de Lolita Editores!',
                command: 'Tecla L (1 Barra Super)',
                damage: 195,
                color: '#3ff0ff',
                description: 'Serie de patadas y latazos con aura azul.'
            },
            ultra: {
                name: 'ULTRA: ¡SILBIDO Y LLUVIA DEL CANGURO!',
                command: 'Tecla M (2 Barras Ultra)',
                damage: 320,
                hits: 12,
                color: '#ffd500',
                description: 'Silba fuerte y desata una ráfaga de 12 golpes con su canguro.'
            },
            assist: {
                name: '¡El Canguro Boxeador!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 140,
                color: '#e8384f',
                description: 'Silba y entra su canguro boxeador tirando derechazos con guantes rojos.'
            },
            finisher: {
                name: '¡NOCAUT EN EL PRIMER ROUND!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'El canguro boxeador te manda a dormir mientras Neke se toma la lata.'
            }
        }
    },
    {
        id: 'javi',
        name: 'JAVI',
        subtitle: 'La Reina de la Hamburguesa',
        badgeNumber: '🍔',
        voiceFemale: true,
        archetype: 'Striker / Yo Abro Los Panes',
        refImage: 'Referencias Personajes/javi_sprites_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/javi/javi-portrait.png',
        bio: 'Polera de Bad Bunny, vans negras, uppercut con salto y ataque especial abriendo los panes calientes al grito de "¡Yo abro los panes!".',
        stats: {
            maxHp: 1000,
            speed: 5.4,
            jumpForce: 14.0,
            attackPower: 1.06,
            defense: 1.0
        },
        appearance: {
            skin: '#e8b38d',
            headgear: 'hair',
            helmetColor: '#7a4e32',
            badgeText: '🍔',
            beard: false,
            earbuds: false,
            hairColor: '#7a4e32',
            jerseyPrimary: '#f5f7fa',
            jerseySecondary: '#e8384f',
            jerseyAccent: '#f06aa6',
            sleevesColor: '#f5f7fa',
            glovesColor: '#e8b38d',
            shortsColor: '#222b3d',
            shoesColor: '#171922',
            auraColor: '#ff9ae0'
        },
        moves: {
            power: {
                name: '¡Yo Abro Los Panes!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 88,
                color: '#ff9ae0',
                projectileStyle: 'burger',
                description: 'Abre los panes calientes con vapor y dispara una hamburguesa directo al rival.'
            },
            dash: {
                name: 'Uppercut con Salto',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 94,
                color: '#ffd500',
                description: 'Salta con el puño en alto conectando un gancho certero.'
            },
            super: {
                name: '¡Yo Abro Los Panes (Doble Queso)!',
                command: 'Tecla L (1 Barra Super)',
                damage: 195,
                color: '#ff9ae0',
                description: 'Ráfaga de pan caliente y combos.'
            },
            ultra: {
                name: 'ULTRA: ¡YO ABRO LOS PANES Y TE HAGO HAMBURGUESA!',
                command: 'Tecla M (2 Barras Ultra)',
                damage: 315,
                hits: 12,
                color: '#ffd500',
                description: 'Combo frenético rematando con panes calientes.'
            },
            assist: {
                name: '¡Pan Calentito al Hocico!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 125,
                color: '#f06aa6',
                description: 'Entra abriendo los panes con vapor para descolocar al oponente.'
            },
            finisher: {
                name: '¡HAMBURGUESA COMPLETA PA’ LA CASA!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Te deja entre los panes listo para servir.'
            }
        }
    },
    {
        id: 'paputo',
        name: 'EL PAPUTO',
        subtitle: 'El Rey del Pisco y el Humo Verde',
        badgeNumber: '🥃',
        archetype: 'Brawler / Green Smoke Strike',
        refImage: 'Referencias Personajes/paputo_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/paputo/paputo-portrait.png',
        bio: 'Parka roja con capucha, botella de pisco en la mano y pantalones cargo. Su ataque final definitivo es el temido Green Smoke Strike.',
        stats: {
            maxHp: 1030,
            speed: 5.2,
            jumpForce: 13.7,
            attackPower: 1.09,
            defense: 1.03
        },
        appearance: {
            skin: '#e0a274',
            headgear: 'cap',
            helmetColor: '#e84a1c',
            badgeText: '🥃',
            beard: true,
            earbuds: false,
            hairColor: '#3a2418',
            jerseyPrimary: '#e84a1c',
            jerseySecondary: '#1c2333',
            jerseyAccent: '#39ff6a',
            sleevesColor: '#e84a1c',
            glovesColor: '#e0a274',
            shortsColor: '#6b675a',
            shoesColor: '#1d1f26',
            auraColor: '#39ff6a'
        },
        moves: {
            power: {
                name: '¡Pisco Strike al Hocico!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 90,
                color: '#ff8c2a',
                projectileStyle: 'pisco',
                description: 'Lanza una botella de pisco girando directo al cuerpo.'
            },
            dash: {
                name: 'Green Smoke Cough',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 95,
                color: '#39ff6a',
                description: 'Tose una densa nube de humo verde que descoloca al rival.'
            },
            super: {
                name: '¡Botellazo de Pisco con Malicia!',
                command: 'Tecla L (1 Barra Super)',
                damage: 195,
                color: '#ff8c2a',
                description: 'Descarga una serie de botellazos de pisco a quemarropa.'
            },
            ultra: {
                name: 'ULTRA: ¡GREEN SMOKE STRIKE!',
                command: 'Tecla M (2 Barras Ultra)',
                damage: 325,
                hits: 12,
                color: '#39ff6a',
                description: 'Ataque final definitivo: envuelve al rival en humo verde tóxico de 12 golpes.'
            },
            assist: {
                name: '¡Nube de Humo Verde!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 130,
                color: '#39ff6a',
                description: 'Entra tosiendo humo verde para abrir el combo.'
            },
            finisher: {
                name: '¡GREEN SMOKE STRIKE MORTAL!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Lo deja mareado entre la nube verde y el olor a pisco.'
            }
        }
    },
    {
        id: 'rodri',
        name: 'EL RODRI',
        subtitle: 'El Businessman Más Resuelto del Grupo',
        badgeNumber: '💼',
        heightScale: 1.18,
        archetype: 'Heavy Executive / Money Rain',
        refImage: 'Referencias Personajes/rodri_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/rodri/rodri-portrait.png',
        bio: 'El más alto del grupo, siempre en terno impecable, reloj dorado y maletín listo. Suda éxito y resuelve cualquier mocha a puro billete y maletinazo.',
        stats: {
            maxHp: 1060,
            speed: 5.1,
            jumpForce: 13.8,
            attackPower: 1.11,
            defense: 1.06
        },
        appearance: {
            skin: '#e2a67a',
            headgear: 'hair',
            helmetColor: '#3a281d',
            badgeText: '💼',
            beard: true,
            earbuds: false,
            hairColor: '#3a281d',
            jerseyPrimary: '#1a2844',
            jerseySecondary: '#f5f7fa',
            jerseyAccent: '#ffd23b',
            sleevesColor: '#1a2844',
            glovesColor: '#e2a67a',
            shortsColor: '#1f232e',
            shoesColor: '#14161d',
            auraColor: '#5fd746'
        },
        moves: {
            power: {
                name: '¡Lluvia de Dólares (Money Rain)!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 92,
                color: '#5fd746',
                projectileStyle: 'dollar',
                description: 'Saca billetes del maletín disparando dólares en ráfaga.'
            },
            dash: {
                name: 'Briefcase Slam',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 100,
                color: '#ffd23b',
                description: 'Azota su maletín ejecutivo desde las alturas.'
            },
            super: {
                name: '¡Maletinazo Ejecutivo!',
                command: 'Tecla L (1 Barra Super)',
                damage: 205,
                color: '#ffd23b',
                description: 'Impacto ejecutivo contundente con lluvia de billetes.'
            },
            ultra: {
                name: 'ULTRA: ¡CIERRE DE CONTRATO MILLONARIO!',
                command: 'Tecla M (2 Barras Ultra)',
                damage: 330,
                hits: 12,
                color: '#5fd746',
                description: 'Combo frenético de 12 golpes rematando con maletinazo y dólares.'
            },
            assist: {
                name: '¡Transferencia Inmediata en Dólares!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 135,
                color: '#5fd746',
                description: 'Entra resolviendo la pelea al instante.'
            },
            finisher: {
                name: '¡LIQUIDACIÓN TOTAL CON EL MALETÍN!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Te compra el pase completo y te deja en quiebra.'
            }
        }
    },
    {
        id: 'inker69',
        name: 'INKER.69',
        subtitle: 'El Ilustrador del Patinete Eléctrico',
        badgeNumber: '✒️',
        archetype: 'Trickster / Modo Illustrator',
        refImage: 'Referencias Personajes/inker69_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/inker69/inker69-portrait.png',
        bio: 'Pelo rubio, lentes oscuros, morral verde, lápiz stylus gigante y su patinete eléctrico. Pasa a Modo Illustrator en blanco y negro para borrar a sus rivales de un trazo.',
        stats: {
            maxHp: 1000,
            speed: 5.5,
            jumpForce: 13.8,
            attackPower: 1.07,
            defense: 1.0
        },
        appearance: {
            skin: '#e4a678',
            headgear: 'hair',
            helmetColor: '#e8c454',
            badgeText: '✒️',
            beard: false,
            earbuds: false,
            hairColor: '#e8c454',
            jerseyPrimary: '#e6dec8',
            jerseySecondary: '#2e5c3a',
            jerseyAccent: '#3ff0ff',
            sleevesColor: '#e6dec8',
            glovesColor: '#e4a678',
            shortsColor: '#6d5136',
            shoesColor: '#191b22',
            auraColor: '#3ff0ff'
        },
        moves: {
            power: {
                name: '¡Salpicadura de Tinta Vectorial!',
                command: '↓ ↘ → + Puño (o Tecla O)',
                type: 'projectile',
                damage: 88,
                color: '#3ff0ff',
                projectileStyle: 'ink',
                description: 'Lanza tinta negra vectorial con trazo directo al cuerpo.'
            },
            dash: {
                name: 'Scooter Dash',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 95,
                color: '#3ff0ff',
                description: 'Acelera en su patinete eléctrico dejando chispas cian.'
            },
            super: {
                name: '¡Stylus Slam con Tinta Negra!',
                command: 'Tecla L (1 Barra Super)',
                damage: 195,
                color: '#3ff0ff',
                description: 'Bate su lápiz stylus gigante bañando al rival en tinta.'
            },
            ultra: {
                name: 'ULTRA: ¡MODO ILLUSTRATOR · CTRL+Z!',
                command: 'Tecla M (2 Barras Ultra)',
                damage: 320,
                hits: 12,
                color: '#3ff0ff',
                description: 'Activa el modo dibujo en blanco y negro y borra al rival en 12 golpes.'
            },
            assist: {
                name: '¡Atropello en Patinete Eléctrico!',
                command: 'Tecla P (Barra de Apoyo)',
                type: 'support',
                damage: 130,
                color: '#2e5c3a',
                description: 'Cruza la arena en scooter tirando tinta.'
            },
            finisher: {
                name: '¡EXPORTADO EN BAJA RESOLUCIÓN!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Te borra la capa completa de un Ctrl+Z.'
            }
        }
    },
    {
        id: 'pux',
        name: 'PUX EL ESCAPARATES',
        subtitle: 'Arquitecto · Tinder & Bomba de Humo',
        badgeNumber: '📐',
        archetype: 'Seductor / Invocador',
        refImage: 'Referencias Personajes/pux_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/pux/pux-portrait.png',
        bio: 'Clásico seductor arquitecto y acérrimo del Tinder. Siempre se va de las fiestas con Bomba de Humo, pasa su auto en segundo plano y ve a la Católica entre pingüinos polares mientras sus 2 MILFs reparten besos.',
        stats: {
            maxHp: 1010,
            speed: 5.5,
            jumpForce: 13.7,
            attackPower: 1.07,
            defense: 1.0
        },
        appearance: {
            skin: '#e4a678',
            headgear: 'hair',
            helmetColor: '#3b2c20',
            badgeText: '📐',
            beard: true,
            earbuds: false,
            hairColor: '#3b2c20',
            jerseyPrimary: '#1f232c',
            jerseySecondary: '#e8eef5',
            jerseyAccent: '#ff4e88',
            sleevesColor: '#1f232c',
            glovesColor: '#e4a678',
            shortsColor: '#1f232c',
            shoesColor: '#332418',
            auraColor: '#7fe8ff'
        },
        moves: {
            power: {
                name: '¡Bomba de Humo!',
                command: 'Tecla R (Llena todo de bruma)',
                type: 'projectile',
                damage: 85,
                color: '#cbd5e1',
                projectileStyle: 'smokecan',
                description: 'Se va de la fiesta sin despedirse y cubre todo el escenario de bruma espesa.'
            },
            dash: {
                name: '¡Pasada del Auto!',
                command: '← + Tecla R / Espacio',
                type: 'dash',
                damage: 110,
                color: '#ffd23b',
                description: 'Su auto negro pasa acelerando en segundo plano y eleva a los jugadores por los aires.'
            },
            super: {
                name: '¡Auto de Pux a Todo Gas!',
                command: 'Tecla L (2 Barras Super)',
                damage: 195,
                color: '#ffd23b',
                description: 'Atropello en segundo plano a máxima velocidad que lanza a todos por los cielos.'
            },
            ultra: {
                name: 'ULTRA: ¡PARTIDO DE LA UC + BESOS DE 2 MILFs!',
                command: 'Tecla M / L (3 Barras Ultra)',
                damage: 330,
                hits: 8,
                color: '#ff4e9b',
                description: 'Pux se sienta de espaldas en un sillón viendo a la UC en una tele polar llena de pingüinos mientras sus 2 MILFs atacan con besos al rival.'
            },
            assist: {
                name: '¡Las 2 MILFs de Tinder!',
                command: 'Tecla E / O (Barra de Apoyo)',
                type: 'support',
                damage: 135,
                color: '#ff4e9b',
                description: 'Entran sus 2 MILFs de Tinder repartiendo patadas voladoras y cachetadas dobles.'
            },
            finisher: {
                name: '¡DESAPARECIÓ CON BOMBA DE HUMO!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Lo deja pagando la cuenta del carrete con -20°C de frío polar.'
            }
        }
    },
    {
        id: 'paranoia',
        name: 'RODRIGO PARANOIA',
        subtitle: 'Periodista Escéptico · Amigo de sus Amigos',
        badgeNumber: '🎙️',
        archetype: 'Press / Modo ConDon',
        refImage: 'Referencias Personajes/paranoia_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/paranoia/paranoia-portrait.png',
        bio: 'Periodista escéptico y temeroso, pero siempre buen tipo y aperrador con sus amigos. Entre cañas, cumpleaños de la Chofa y after office con los del Clinic, al activar su Ultimate pasa a Modo ConDon y hace llover preservativos y espermatozoides. ¡SAPEE!',
        stats: {
            maxHp: 1020,
            speed: 5.3,
            jumpForce: 13.8,
            attackPower: 1.07,
            defense: 1.03
        },
        appearance: {
            skin: '#e0a274',
            headgear: 'hair',
            helmetColor: '#2b1d14',
            badgeText: '🎙️',
            beard: true,
            earbuds: false,
            hairColor: '#2b1d14',
            jerseyPrimary: '#7d532c',
            jerseySecondary: '#1e3a5f',
            jerseyAccent: '#ffd23b',
            sleevesColor: '#7d532c',
            glovesColor: '#e0a274',
            shortsColor: '#1e2536',
            shoesColor: '#5c3a22',
            auraColor: '#ff9ae0'
        },
        moves: {
            power: {
                name: '¡Flash Cegador de Prensa!',
                command: '↓ ↘ → + Puño (o Tecla R)',
                type: 'projectile',
                damage: 88,
                color: '#fff8b8',
                projectileStyle: 'flash',
                description: 'Dispara un fogonazo fotográfico cegador al grito de ¡SAPEE!'
            },
            dash: {
                name: '¡Microfonazo de Reporteo!',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 96,
                color: '#ffd23b',
                description: 'Embiste repartiendo golpes con su micrófono PRESS y cámara en mano.'
            },
            super: {
                name: '¡Crisis de Paranoia en Vivo!',
                command: 'Tecla R / ← + R (2 Barras Super)',
                damage: 198,
                color: '#ff6644',
                description: 'Descarga ondas espirales de paranoia tras un after office con los del Clinic.'
            },
            ultra: {
                name: 'ULTRA: ¡LOS DEJAMOS "CONDÓN" RODRIGO PARANOIA!',
                command: 'Tecla L / R (3 Barras Ultra)',
                damage: 335,
                hits: '10s',
                color: '#ff9ae0',
                description: 'Se enfunda su traje Modo ConDon durante 10 segundos y hace llover preservativos y espermatozoides por todo el escenario.'
            },
            assist: {
                name: '¡After Office con los del Clinic!',
                command: 'Tecla E / O (Barra de Apoyo)',
                type: 'support',
                damage: 132,
                color: '#ffd23b',
                description: 'Entra aperrando con los cabros rumbo al cumple de la Chofa.'
            },
            finisher: {
                name: '¡SAPEE! ¡ENTREVISTA CON LA MEDIA CAÑA!',
                command: '↓↓ + Y/P en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Lo deja hecho pebre en vivo y se va al after office con los del Clinic.'
            }
        }
    },
    {
        id: 'simone',
        name: 'SIMONE DE PARÍS',
        subtitle: 'Jefe Final · Malabarista Artista en Combi',
        badgeNumber: '🎪',
        archetype: 'Jefe Final / Circo Francés',
        isBoss: true,
        secret: true,
        refImage: 'Referencias Personajes/simone_base_8bit.jpg',
        refImageFallback: 'jugar/assets/fighters/simone/simone-portrait.png',
        bio: 'Vive en Francia hace 10 años haciendo malabares profesionales y viviendo del arte con su combi. Es el Jefe Final secreto del Modo Historia en una París en llamas.',
        stats: {
            maxHp: 1120,
            speed: 5.8,
            jumpForce: 14.4,
            attackPower: 1.24,
            defense: 1.3
        },
        appearance: {
            skin: '#e4a678',
            headgear: 'hair',
            helmetColor: '#191c28',
            badgeText: '🎪',
            beard: true,
            earbuds: false,
            hairColor: '#3b2416',
            jerseyPrimary: '#1e2e4a',
            jerseySecondary: '#e8eef5',
            jerseyAccent: '#ef4135',
            sleevesColor: '#e8eef5',
            glovesColor: '#e4a678',
            shortsColor: '#1e2e4a',
            shoesColor: '#14161e',
            auraColor: '#ffd23b'
        },
        moves: {
            power: {
                name: '¡Baguette Toss & Clavas!',
                command: '↓ ↘ → + Puño (o Tecla R)',
                type: 'projectile',
                damage: 98,
                color: '#d9842b',
                projectileStyle: 'baguette',
                description: 'Lanza baguettes crujientes y clavas de malabares a toda velocidad.'
            },
            dash: {
                name: 'Acrobatic Flip & Spin',
                command: '↓ ↙ ← + Patada',
                type: 'dash',
                damage: 112,
                color: '#ffd23b',
                description: 'Salto mortal y paro de manos girando sobre una baguette.'
            },
            super: {
                name: '¡SUPER: SNAIL LICK (¡SLURP!) 🐌!',
                command: '← + Tecla R (2 Barras)',
                damage: 225,
                color: '#ffd23b',
                description: 'Invoca caracoles franceses gigantes con brillo circense.'
            },
            ultra: {
                name: 'ULTRA: ¡CIRCO DE PARÍS EN LLAMAS!',
                command: 'Tecla L (3 Barras Ultra)',
                damage: 360,
                hits: 12,
                color: '#ef4135',
                description: 'Descarga 12 golpes acrobáticos bajo tormenta crítica de París.'
            },
            assist: {
                name: '¡La Combi Artística de París!',
                command: 'Tecla E / O (Barra de Apoyo)',
                type: 'support',
                damage: 145,
                color: '#148f9c',
                description: 'Su combi bohemia cruza París atropellando con bandera francesa.'
            },
            finisher: {
                name: '¡GRAN FINALE DEL CIRCO PARISINO!',
                command: 'ESPACIO en "¡ACÁBALO WN!"',
                type: 'humiliation',
                description: 'Te aplasta con su combi y 100 baguettes ardientes.'
            }
        }
    }
];

// Load custom characters created by the user in localStorage
function isBlockedCustomCharacter(c) {
    if (!c) return false;
    const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return norm(c.name) === 'mati putoi' || norm(c.short) === 'mati putoi';
}

function loadRoster() {
    const saved = localStorage.getItem('nimbus_custom_characters_v1');
    let customList = [];
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                customList = parsed.filter((c) => !isBlockedCustomCharacter(c));
                if (customList.length !== parsed.length) {
                    localStorage.setItem('nimbus_custom_characters_v1', JSON.stringify(customList));
                }
            }
        } catch (e) {
            console.warn('Error loading custom characters:', e);
        }
    }
    return [...DEFAULT_CHARACTERS, ...customList];
}

function saveCustomCharacter(charObj) {
    const saved = localStorage.getItem('nimbus_custom_characters_v1');
    let customList = [];
    if (saved) {
        try {
            customList = JSON.parse(saved);
        } catch (e) {}
    }
    // Replace if same id exists
    customList = customList.filter(c => c.id !== charObj.id);
    customList.push(charObj);
    localStorage.setItem('nimbus_custom_characters_v1', JSON.stringify(customList));
    window.NIMBUS_ROSTER = loadRoster();
    return window.NIMBUS_ROSTER;
}

window.NIMBUS_ROSTER = loadRoster();
window.saveCustomCharacter = saveCustomCharacter;
window.loadRoster = loadRoster;
