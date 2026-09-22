package soa.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import soa.entity.Category;
import soa.repository.CategoryRepository;

@Service
public class CategoryService {

    @Autowired
    private CategoryRepository categoryRepository;

    // Add Category
    public Category addCategory(Category category) {
        return categoryRepository.save(category);
    }

    // Get All Categories
    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }

    // Update Category
    public Category updateCategory(Long id, Category category) {

        Optional<Category> existingCategory = categoryRepository.findById(id);

        if (existingCategory.isPresent()) {
            Category update = existingCategory.get();

            update.setCategoryName(category.getCategoryName());
            update.setDescription(category.getDescription());

            return categoryRepository.save(update);
        }

        return null;
    }

    // Delete Category
    public String deleteCategory(Long id) {

        if (categoryRepository.existsById(id)) {
            categoryRepository.deleteById(id);
            return "Category Deleted Successfully";
        }

        return "Category Not Found";
    }
}