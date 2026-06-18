//Seletores
const container = document.getElementById('pokedex-container');
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const btnSearch = document.getElementById('btn-search');
const btnRandom = document.getElementById('btn-random');
const btnReset = document.getElementById('btn-reset');
const btnFavorites = document.getElementById('btn-favorites');

//seletores do Modal
const modal = document.getElementById('pokemon-modal');
const closeModal = document.getElementById('close-modal');
const modalImg = document.getElementById('modal-img');
const modalName = document.getElementById('modal-name');
const modalId = document.getElementById('modal-id');
const modalTypes = document.getElementById('modal-types');
const modalHeight = document.getElementById('modal-height');
const modalWeight = document.getElementById('modal-weight');
const modalAbilities = document.getElementById('modal-abilities');

//Banco de dados
let allPokemons = [];
let favoritePokemons = JSON.parse(localStorage.getItem('pokedex_favorites')) || [];
let showingFavoritesOnly = false;

// Tradutor de tipos para o filtro
const typeMap = {
    'fire': 'fogo',
    'water': 'agua',
    'grass': 'planta',
    'electric': 'eletricidade'
};

//INICIALIZAÇÃO 
async function initializePokedex() {
    container.innerHTML = `<div class="status-msg">Carregando dados com alta performance...</div>`;
    
    try {
        const response = await fetch('https://pokeapi.co/api/v2/pokemon?limit=151');
        const data = await response.json();
        
        //Mapeia e constrói os dados localmente
        allPokemons = data.results.map(pokemon => {
            //Pega a URL (ex: https://pokeapi.co/api/v2/pokemon/25/) e extrai o ID
            const idParts = pokemon.url.split('/');
            const id = parseInt(idParts[idParts.length - 2]);
            
            return {
                id: id,
                name: pokemon.name,
                //Monta o link direto da imagem se baseamdo no ID extraído
                image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`
            };
        });
        
        renderCards(allPokemons);
        
    } catch (error) {
        container.innerHTML = `<div class="status-msg">Erro de conexão com a API.</div>`;
        console.error(error);
    }
}

//RENDERIZAÇÃO INSTANTÂNEA DOS CARDS
function renderCards(list) {
    container.innerHTML = "";
    
    if (list.length === 0) {
        container.innerHTML = `<div class="status-msg">Nenhum Pokémon encontrado.</div>`;
        return;
    }

    list.forEach(pokemon => {
        const isFavorite = favoritePokemons.includes(pokemon.id);
        const card = document.createElement('div');
        card.classList.add('pokemon-card');
        
        //Card limpo, sem o badge de tipo para salvar as requisições extras
        card.innerHTML = `
            <div class="favorite-icon ${isFavorite ? 'active' : ''}" data-id="${pokemon.id}">♥</div>
            <img src="${pokemon.image}" alt="${pokemon.name}" loading="lazy">
            <div class="pokemon-id">#${pokemon.id.toString().padStart(3, '0')}</div>
            <div class="pokemon-name">${pokemon.name}</div>
        `;
        
        //Abre os detalhes
        card.addEventListener('click', (e) => {
            if (!e.target.classList.contains('favorite-icon')) {
                openPokemonDetails(pokemon);
            }
        });

        //Alterna Favoritos
        const heartIcon = card.querySelector('.favorite-icon');
        heartIcon.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFavorite(pokemon.id, heartIcon);
        });
        
        container.appendChild(card);
    });
}

// LAZY LOADING FETCH INDIVIDUAL SOB DEMANDA (No clique)
async function openPokemonDetails(basicPokemon) {
    //Exibe o modal instantaneamente em "estado de carregamento"
    modal.classList.remove('hidden');
    modalImg.src = basicPokemon.image;
    modalName.innerText = basicPokemon.name;
    modalId.innerText = `#${basicPokemon.id.toString().padStart(3, '0')}`;
    modalTypes.innerText = "Carregando...";
    modalHeight.innerText = "-";
    modalWeight.innerText = "-";
    modalAbilities.innerHTML = "<li>Carregando...</li>";

    try {
        const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${basicPokemon.id}`);
        const detailedData = await response.json();

        //Atualiza o modal com os dados reais recém-chegados
        const typesTranslated = detailedData.types.map(t => typeMap[t.type.name] || t.type.name).join(' / ');
        modalTypes.innerText = typesTranslated;

        modalHeight.innerText = `${(detailedData.height / 10).toFixed(1)} m`;
        modalWeight.innerText = `${(detailedData.weight / 10).toFixed(1)} kg`;

        modalAbilities.innerHTML = "";
        detailedData.abilities.forEach(abilityInfo => {
            const li = document.createElement('li');
            li.innerText = abilityInfo.ability.name.replace('-', ' ');
            modalAbilities.appendChild(li);
        });

    } catch (error) {
        modalTypes.innerText = "Erro ao carregar dados";
        modalAbilities.innerHTML = "";
    }
}

//Fechamento do Modal
closeModal.addEventListener('click', () => modal.classList.add('hidden'));
window.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

//SISTEMA DE FAVORITOS
function toggleFavorite(id, iconElement) {
    if (favoritePokemons.includes(id)) {
        favoritePokemons = favoritePokemons.filter(favId => favId !== id);
        iconElement.classList.remove('active');
    } else {
        favoritePokemons.push(id);
        iconElement.classList.add('active');
    }
    localStorage.setItem('pokedex_favorites', JSON.stringify(favoritePokemons));
    if (showingFavoritesOnly) showFavorites();
}

function showFavorites() {
    showingFavoritesOnly = true;
    btnFavorites.classList.add('btn-favorites-active');
    typeFilter.value = "todos"; 
    const filteredFavorites = allPokemons.filter(p => favoritePokemons.includes(p.id));
    renderCards(filteredFavorites);
}

btnFavorites.addEventListener('click', showFavorites);

//OTIMIZAÇÃO FILTRO POR TIPO
typeFilter.addEventListener('change', async (e) => {
    showingFavoritesOnly = false;
    btnFavorites.classList.remove('btn-favorites-active');
    
    const selectedType = e.target.value;
    if (selectedType === 'todos') {
        renderCards(allPokemons);
        return;
    }

    //Busca o termo em inglês mapeado (ex: "agua" -> "water")
    const apiType = Object.keys(typeMap).find(key => typeMap[key] === selectedType);
    
    container.innerHTML = `<div class="status-msg">Consultando Pokémons do tipo ${selectedType}...</div>`;
    
    try {
        //Apenas 1 requisição para o endpoint de tipo (Ele devolve todos os pokemon daquele tipo)
        const response = await fetch(`https://pokeapi.co/api/v2/type/${apiType}`);
        const data = await response.json();
        
        //Pega os nomes da resposta
        const validPokemonNames = data.pokemon.map(p => p.pokemon.name);
        
        //Cruza os nomes do tipo com a nossa lista já carregada
        const filteredList = allPokemons.filter(p => validPokemonNames.includes(p.name));
        renderCards(filteredList);

    } catch (error) {
        container.innerHTML = `<div class="status-msg">Erro ao filtrar por tipo.</div>`;
    }
});

//PESQUISA E DEMAIS BOTÕES
function executeSearch() {
    showingFavoritesOnly = false;
    btnFavorites.classList.remove('btn-favorites-active');
    
    const query = searchInput.value.toLowerCase().trim();
    if (!query) return;

    const matchedPokemons = allPokemons.filter(p => p.name.includes(query) || p.id.toString() === query);
    renderCards(matchedPokemons);
}

btnSearch.addEventListener('click', executeSearch);
searchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') executeSearch(); });

btnRandom.addEventListener('click', () => {
    showingFavoritesOnly = false;
    btnFavorites.classList.remove('btn-favorites-active');
    const randomIndex = Math.floor(Math.random() * allPokemons.length);
    renderCards([allPokemons[randomIndex]]);
});

btnReset.addEventListener('click', () => {
    showingFavoritesOnly = false;
    btnFavorites.classList.remove('btn-favorites-active');
    searchInput.value = "";
    typeFilter.value = "todos";
    renderCards(allPokemons);
});

//Chama o script principal 
initializePokedex();
